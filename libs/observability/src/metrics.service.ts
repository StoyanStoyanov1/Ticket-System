import { Injectable } from '@nestjs/common';
import {
  collectDefaultMetrics,
  Gauge,
  Histogram,
  Registry,
} from '@prometheus-io/client';

export interface Sample {
  labels?: Record<string, string>;
  value: number;
}

@Injectable()
export class MetricsService {
  readonly registry = new Registry();
  private readonly requests = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status'],
    registers: [this.registry],
  });

  constructor() {
    collectDefaultMetrics({ register: this.registry });
  }

  observeRequest(
    labels: { method: string; route: string; status: number },
    seconds: number,
  ) {
    this.requests.observe(labels, seconds);
  }

  gauge(
    name: string,
    help: string,
    labelNames: string[],
    read: () => Promise<Sample[]>,
  ) {
    new Gauge({
      name,
      help,
      labelNames,
      registers: [this.registry],
      async collect() {
        try {
          const samples = await read();
          this.reset();
          for (const { labels = {}, value } of samples) {
            this.set(labels, value);
          }
        } catch {
          this.reset();
          if (!labelNames.length) {
            this.set(Number.NaN);
          }
        }
      },
    });
  }
}
