import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RedisCacheService } from '../../../src/cache/redis-cache.service.js';

const redis = vi.hoisted(() => ({
  on: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
  incr: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('ioredis', () => ({
  Redis: vi.fn(function () {
    return redis;
  }),
}));

describe('RedisCacheService', () => {
  let cache: RedisCacheService;

  beforeEach(() => {
    vi.clearAllMocks();
    redis.get.mockResolvedValue(null);
    redis.set.mockResolvedValue('OK');
    redis.del.mockResolvedValue(1);
    redis.incr.mockResolvedValue(1);
    cache = new RedisCacheService(
      new ConfigService({ REDIS_URL: 'redis://test' }),
    );
  });

  it('returns a cached value without loading it', async () => {
    redis.get.mockResolvedValue('{"id":1}');
    const load = vi.fn();

    await expect(cache.getOrLoad('key', 60, load)).resolves.toEqual({ id: 1 });
    expect(load).not.toHaveBeenCalled();
  });

  it('loads and stores a missing value', async () => {
    await cache.getOrLoad('key', 60, () => Promise.resolve({ id: 1 }));

    expect(redis.set).toHaveBeenCalledWith('key', '{"id":1}', 'EX', 60);
  });

  it('loads the value when Redis is down', async () => {
    redis.get.mockRejectedValue(new Error('down'));
    redis.set.mockRejectedValue(new Error('down'));
    redis.del.mockRejectedValue(new Error('down'));
    redis.incr.mockRejectedValue(new Error('down'));

    await expect(
      cache.getOrLoad('key', 60, () => Promise.resolve(1)),
    ).resolves.toBe(1);
    await expect(cache.getVersion('version')).resolves.toBe('0');
    await expect(cache.delete('key')).resolves.toBeUndefined();
    await expect(cache.bumpVersion('version')).resolves.toBeUndefined();
  });

  it('loads once for concurrent requests of the same key', async () => {
    const load = vi.fn().mockResolvedValue(1);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => cache.getOrLoad('key', 60, load)),
    );

    expect(load).toHaveBeenCalledTimes(1);
    expect(results).toEqual(Array(10).fill(1));
  });

  it('neither stores nor remembers a failed load', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('database'))
      .mockResolvedValue(1);

    await expect(cache.getOrLoad('key', 60, load)).rejects.toThrow('database');
    expect(redis.set).not.toHaveBeenCalled();
    await expect(cache.getOrLoad('key', 60, load)).resolves.toBe(1);
  });

  it('does not store a value deleted while it was loading', async () => {
    let finish: (value: string) => void = () => {};
    const load = vi.fn(
      () => new Promise<string>((resolve) => (finish = resolve)),
    );
    const loading = cache.getOrLoad('key', 60, load);
    await vi.waitFor(() => expect(load).toHaveBeenCalled());

    await cache.delete('key');
    finish('stale');

    await expect(loading).resolves.toBe('stale');
    expect(redis.set).not.toHaveBeenCalled();
  });
});
