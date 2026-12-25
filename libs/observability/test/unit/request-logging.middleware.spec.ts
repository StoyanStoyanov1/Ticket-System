import { EventEmitter } from 'node:events';
import { Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentCorrelationId } from '../../src/correlation.js';
import { RequestLoggingMiddleware } from '../../src/request-logging.middleware.js';

describe('RequestLoggingMiddleware', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  const handle = (url: string, header?: string) => {
    const response = Object.assign(new EventEmitter(), {
      statusCode: 201,
      setHeader: vi.fn(),
    });
    let seen: string | undefined;
    new RequestLoggingMiddleware().use(
      {
        method: 'POST',
        originalUrl: url,
        get: () => header,
      } as unknown as Request,
      response as unknown as Response,
      () => {
        seen = currentCorrelationId();
      },
    );
    response.emit('finish');
    return { seen, response };
  };

  it('keeps the id it receives and returns it', () => {
    const { seen, response } = handle('/bookings', 'abcdef123456');

    expect(seen).toBe('abcdef123456');
    expect(response.setHeader).toHaveBeenCalledWith(
      'X-Request-Id',
      'abcdef123456',
    );
  });

  it.each([undefined, 'short', 'x'.repeat(65), 'bad id\nwith break'])(
    'creates an id instead of %s',
    (header) => {
      const { seen } = handle('/bookings', header);

      expect(seen).toMatch(/^[0-9a-f-]{36}$/);
    },
  );

  it('logs the request without its query string', () => {
    handle('/events?search=secret');

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^POST \/events 201 \d+ms$/),
    );
  });

  it.each(['/health', '/metrics'])('does not log %s', (path) => {
    handle(path);

    expect(log).not.toHaveBeenCalled();
  });
});
