import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventPublisher } from '../../src/event-publisher.js';
import { OutboxRelayService } from '../../src/outbox-relay.service.js';

describe('OutboxRelayService', () => {
  const row = {
    id: 'message-1',
    topic: 'event-created',
    messageKey: 'event-1',
    payload: { eventId: 'event-1' },
    createdAt: new Date('2027-01-01T10:00:00Z'),
  };
  const query = {
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    setLock: vi.fn().mockReturnThis(),
    setOnLocked: vi.fn().mockReturnThis(),
    getMany: vi.fn(),
  };
  const manager = {
    createQueryBuilder: vi.fn(() => query),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const dataSource = {
    manager,
    transaction: vi.fn((work) => work(manager)),
  };
  const publisher = { publish: vi.fn() };
  let relay: OutboxRelayService;

  const build = (env: Record<string, string> = {}) =>
    new OutboxRelayService(
      dataSource as unknown as DataSource,
      publisher as EventPublisher,
      new ConfigService(env),
    );

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    query.getMany.mockResolvedValue([row]);
    publisher.publish.mockResolvedValue(undefined);
    relay = build();
  });

  afterEach(async () => {
    await relay.onModuleDestroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('publishes the waiting rows and marks them as published', async () => {
    await expect(relay.publishPending()).resolves.toBe(1);

    expect(query.setOnLocked).toHaveBeenCalledWith('skip_locked');
    expect(query.limit).toHaveBeenCalledWith(100);
    expect(publisher.publish).toHaveBeenCalledWith([
      {
        topic: 'event-created',
        key: 'event-1',
        envelope: {
          messageId: 'message-1',
          occurredAt: '2027-01-01T10:00:00.000Z',
          data: { eventId: 'event-1' },
        },
      },
    ]);
    expect(manager.update).toHaveBeenCalledOnce();
  });

  it('sends the correlation id in the envelope', async () => {
    query.getMany.mockResolvedValue([{ ...row, correlationId: 'abc-12345' }]);

    await relay.publishPending();

    expect(publisher.publish).toHaveBeenCalledWith([
      expect.objectContaining({
        envelope: expect.objectContaining({ correlationId: 'abc-12345' }),
      }),
    ]);
  });

  it('does nothing without waiting rows', async () => {
    query.getMany.mockResolvedValue([]);

    await expect(relay.publishPending()).resolves.toBe(0);
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('leaves the rows waiting when publishing fails', async () => {
    publisher.publish.mockRejectedValue(new Error('down'));

    await expect(relay.publishPending()).rejects.toThrow('down');
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('tries every second and warns once while publishing fails', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    publisher.publish.mockRejectedValue(new Error('down'));

    relay.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(3000);

    expect(publisher.publish).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledOnce();

    publisher.publish.mockResolvedValue(undefined);
    await vi.advanceTimersByTimeAsync(1000);

    expect(log).toHaveBeenCalledOnce();
  });

  it('removes old rows at most once an hour', async () => {
    relay.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(5000);

    expect(manager.delete).toHaveBeenCalledOnce();
  });

  it('stops after the module is destroyed', async () => {
    relay.onApplicationBootstrap();
    await relay.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(3000);

    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('does not start when it is disabled', async () => {
    relay = build({ OUTBOX_RELAY_ENABLED: 'false' });

    relay.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(3000);

    expect(publisher.publish).not.toHaveBeenCalled();
  });
});
