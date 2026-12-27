import { describe, expect, it } from 'vitest';
import { MetricsService } from '../../src/metrics.service.js';

describe('MetricsService', () => {
  it('counts requests by method, route and status', async () => {
    const metrics = new MetricsService();

    metrics.observeRequest(
      { method: 'GET', route: '/bookings/:id', status: 200 },
      0.02,
    );

    await expect(metrics.registry.metrics()).resolves.toContain(
      'http_request_duration_seconds_count{method="GET",route="/bookings/:id",status="200"} 1',
    );
  });

  it('reads a gauge when the metrics are requested', async () => {
    const metrics = new MetricsService();
    let waiting = 3;
    metrics.gauge('waiting', 'Waiting', [], async () => [{ value: waiting }]);

    await expect(metrics.registry.metrics()).resolves.toContain('waiting 3');
    waiting = 5;
    await expect(metrics.registry.metrics()).resolves.toContain('waiting 5');
  });

  it('does not report an old value when a gauge cannot be read', async () => {
    const metrics = new MetricsService();
    metrics.gauge('waiting', 'Waiting', [], () =>
      Promise.reject(new Error('down')),
    );

    await expect(metrics.registry.metrics()).resolves.toContain('waiting Nan');
  });
});
