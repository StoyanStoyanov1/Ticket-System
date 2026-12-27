import { afterEach, describe, expect, it, vi } from 'vitest';
import { HealthRegistry } from '../../src/health-registry.js';

describe('HealthRegistry', () => {
  const up = () => Promise.resolve();
  const down = () => Promise.reject(new Error('down'));

  afterEach(() => vi.useRealTimers());

  it('reports ok when every dependency answers', async () => {
    const health = new HealthRegistry();
    health.register('database', up, { critical: true });
    health.register('kafka', up);

    await expect(health.report()).resolves.toEqual({
      status: 'ok',
      database: 'up',
      kafka: 'up',
    });
  });

  it('is degraded when an optional dependency is down', async () => {
    const health = new HealthRegistry();
    health.register('database', up, { critical: true });
    health.register('kafka', down);

    await expect(health.report()).resolves.toEqual({
      status: 'degraded',
      database: 'up',
      kafka: 'down',
    });
  });

  it('is an error when a critical dependency is down', async () => {
    const health = new HealthRegistry();
    health.register('database', down, { critical: true });
    health.register('kafka', down);

    await expect(health.report()).resolves.toMatchObject({ status: 'error' });
  });

  it('treats a check that does not answer as down', async () => {
    vi.useFakeTimers();
    const health = new HealthRegistry();
    health.register('redis', () => new Promise(() => {}));

    const report = health.report();
    await vi.advanceTimersByTimeAsync(2000);

    await expect(report).resolves.toEqual({
      status: 'degraded',
      redis: 'down',
    });
  });
});
