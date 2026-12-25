import { randomUUID } from 'node:crypto';
import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { runWithCorrelationId } from './correlation.js';

const HEADER = 'X-Request-Id';
const VALID_ID = /^[A-Za-z0-9-]{8,64}$/;
const SILENT_PATHS = new Set(['/health', '/metrics']);

@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(request: Request, response: Response, next: NextFunction) {
    const startedAt = performance.now();
    const received = request.get(HEADER);
    const correlationId =
      received && VALID_ID.test(received) ? received : randomUUID();
    const path = request.originalUrl.split('?')[0];
    response.setHeader(HEADER, correlationId);
    response.on('finish', () => {
      if (!SILENT_PATHS.has(path)) {
        const duration = Math.round(performance.now() - startedAt);
        runWithCorrelationId(correlationId, () =>
          this.logger.log(
            `${request.method} ${path} ${response.statusCode} ${duration}ms`,
          ),
        );
      }
    });
    runWithCorrelationId(correlationId, next);
  }
}
