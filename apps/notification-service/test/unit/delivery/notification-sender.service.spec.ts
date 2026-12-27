import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mailer } from '../../../src/delivery/mailer.js';
import { NotificationSenderService } from '../../../src/delivery/notification-sender.service.js';

describe('NotificationSenderService', () => {
  const query = vi.fn();
  const update = vi.fn();
  const mailer = { send: vi.fn() };
  const database = {
    transaction: (work: (manager: object) => unknown) =>
      work({ query, update }),
  };
  const fullBatch = Array.from({ length: 50 }, (_, index) => ({
    id: `notification-${index}`,
    type: 'event-created',
    payload: { title: 'Show', startsAt: '2030-07-10T17:00:00Z' },
    attempts: 0,
    email: 'ivan@example.com',
    name: 'Ivan',
    correlationId: null,
  }));
  let sender: NotificationSenderService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    query.mockResolvedValueOnce(fullBatch).mockResolvedValue([]);
    sender = new NotificationSenderService(
      database as unknown as DataSource,
      mailer as unknown as Mailer,
      { get: () => undefined } as unknown as ConfigService,
    );
    sender.onApplicationBootstrap();
  });

  afterEach(async () => {
    await sender.onModuleDestroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('takes the next batch at once after a full one', async () => {
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(10);

    expect(query).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(4000);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('waits when nothing from a full batch was sent', async () => {
    mailer.send.mockRejectedValue(new Error('down'));

    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(4000);

    expect(query).toHaveBeenCalledTimes(1);
  });
});
