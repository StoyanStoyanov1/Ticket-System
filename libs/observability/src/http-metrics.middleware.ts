import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { MetricsService } from './metrics.service.js';

const IGNORED_ROUTES = new Set(['/health', '/metrics']);

@Injectable()
export class HttpMetricsMiddleware implements NestMiddleware {
  constructor(private readonly metrics: MetricsService) {}

  use(request: Request, response: Response, next: NextFunction) {
    const startedAt = performance.now();
    response.on('finish', () => {
      const path = (request.route as { path?: unknown } | undefined)?.path;
      const route =
        typeof path === 'string' && !path.includes('*') ? path : 'unmatched';
      if (!IGNORED_ROUTES.has(route)) {
        this.metrics.observeRequest(
          { method: request.method, route, status: response.statusCode },
          (performance.now() - startedAt) / 1000,
        );
      }
    });
    next();
  }
}
