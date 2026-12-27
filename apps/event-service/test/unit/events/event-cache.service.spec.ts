import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RedisCacheService } from '../../../src/cache/redis-cache.service.js';
import { EventCacheService } from '../../../src/events/services/event-cache.service.js';

describe('EventCacheService', () => {
  const redis = {
    getOrLoad: vi.fn(),
    getVersion: vi.fn(),
    delete: vi.fn(),
    bumpVersion: vi.fn(),
  };
  const load = () => Promise.resolve(null);
  const cache = new EventCacheService(redis as unknown as RedisCacheService);
  const keys = () => redis.getOrLoad.mock.calls.map(([key]) => key as string);

  beforeEach(() => {
    vi.clearAllMocks();
    redis.getVersion.mockResolvedValue('3');
  });

  it('keeps an event for five minutes', async () => {
    await cache.detail('ABC', load);

    expect(redis.getOrLoad).toHaveBeenCalledWith(
      'events:detail:abc',
      300,
      load,
    );
  });

  it('keeps a list for a minute under the current version', async () => {
    await cache.list({ limit: 20 }, load);

    expect(keys()[0]).toMatch(/^events:list:v3:[0-9a-f]{64}$/);
    expect(redis.getOrLoad.mock.calls[0][1]).toBe(60);
  });

  it('builds the key from the filter values only', async () => {
    await cache.list({ cityId: 'a', limit: 20 }, load);
    await cache.list({ limit: 20, to: undefined, cityId: 'a' }, load);
    await cache.list({ cityId: 'b', limit: 20 }, load);

    expect(keys()[0]).toBe(keys()[1]);
    expect(keys()[0]).not.toBe(keys()[2]);
  });

  it('removes the event and outdates the lists', async () => {
    await cache.invalidate('abc');

    expect(redis.delete).toHaveBeenCalledWith('events:detail:abc');
    expect(redis.bumpVersion).toHaveBeenCalledWith('events:list:version');
  });
});
