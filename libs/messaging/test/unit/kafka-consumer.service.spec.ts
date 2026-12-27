import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentCorrelationId } from '@app/observability';
import { KafkaConsumerService } from '../../src/kafka-consumer.service.js';

const kafka = vi.hoisted(() => ({
  producer: { connect: vi.fn(), send: vi.fn(), disconnect: vi.fn() },
  consumer: {
    events: { CRASH: 'crash' },
    on: vi.fn(),
    connect: vi.fn(),
    subscribe: vi.fn(),
    run: vi.fn(),
    disconnect: vi.fn(),
  },
}));

vi.mock('kafkajs', () => ({
  Kafka: class {
    producer() {
      return kafka.producer;
    }

    consumer() {
      return kafka.consumer;
    }
  },
  logLevel: { NOTHING: 0 },
  Partitioners: { DefaultPartitioner: vi.fn() },
}));

describe('KafkaConsumerService', () => {
  const heartbeat = vi.fn().mockResolvedValue(undefined);
  const handler = vi.fn();
  const key = Buffer.from('event-1');
  const message = (value: string) => ({ key, value: Buffer.from(value) });
  const valid = message('{"data":{"eventId":"event-1"}}');

  const build = (env: Record<string, string> = {}) => {
    const service = new KafkaConsumerService(
      new ConfigService(env),
      'booking-service',
    );
    service.register('event-created', handler);
    return service;
  };

  const deadLetter = (value: Buffer, error: unknown) => ({
    topic: 'event-created.dlq',
    messages: [{ key, value, headers: { error } }],
  });

  beforeEach(() => {
    vi.resetAllMocks();
    heartbeat.mockResolvedValue(undefined);
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const run = async (work: Promise<void>) => {
    await vi.runAllTimersAsync();
    await work;
  };

  it('passes the data of a message to the handler', async () => {
    await run(build().process('event-created', valid, heartbeat));

    expect(handler).toHaveBeenCalledWith({ eventId: 'event-1' }, {});
    expect(kafka.producer.send).not.toHaveBeenCalled();
  });

  it.each([
    [
      '{"messageId":"message-1","correlationId":"abc-12345","data":{}}',
      'abc-12345',
    ],
    ['{"messageId":"message-1","data":{}}', 'message-1'],
  ])('handles %s under the id %s', async (value, expected) => {
    let seen: string | undefined;
    handler.mockImplementation(async () => {
      seen = currentCorrelationId();
    });

    await run(build().process('event-created', message(value), heartbeat));

    expect(seen).toBe(expected);
  });

  it('retries a failed message and succeeds', async () => {
    handler.mockRejectedValueOnce(new Error('busy'));

    await run(build().process('event-created', valid, heartbeat));

    expect(handler).toHaveBeenCalledTimes(2);
    expect(heartbeat).toHaveBeenCalledTimes(1);
    expect(kafka.producer.send).not.toHaveBeenCalled();
  });

  it('moves a message to the DLQ after three failures', async () => {
    handler.mockRejectedValue(new Error('broken'));

    await run(build().process('event-created', valid, heartbeat));

    expect(handler).toHaveBeenCalledTimes(3);
    expect(kafka.producer.send).toHaveBeenCalledWith(
      deadLetter(valid.value, 'broken'),
    );
  });

  it.each([
    { code: 'ECONNREFUSED' },
    { code: 'ENOTFOUND' },
    { code: '57P03' },
    { code: '08006' },
    { message: 'Connection terminated unexpectedly' },
  ])('waits for the database after %o', async (problem) => {
    for (let i = 0; i < 5; i++) {
      handler.mockRejectedValueOnce(Object.assign(new Error('down'), problem));
    }

    await run(build().process('event-created', valid, heartbeat));

    expect(handler).toHaveBeenCalledTimes(6);
    expect(heartbeat).toHaveBeenCalledTimes(5);
    expect(kafka.producer.send).not.toHaveBeenCalled();
  });

  it('stops waiting on shutdown without moving the message', async () => {
    handler.mockRejectedValue(
      Object.assign(new Error('down'), { code: 'ECONNREFUSED' }),
    );
    const service = build();
    const failed = expect(
      service.process('event-created', valid, heartbeat),
    ).rejects.toThrow('down');

    await vi.advanceTimersByTimeAsync(25_000);
    await service.onModuleDestroy();
    await vi.runAllTimersAsync();

    await failed;
    expect(kafka.producer.send).not.toHaveBeenCalled();
  });

  it.each(['not json', '{}', 'null'])(
    'moves %s to the DLQ at once',
    async (value) => {
      const invalid = message(value);

      await run(build().process('event-created', invalid, heartbeat));

      expect(handler).not.toHaveBeenCalled();
      expect(kafka.producer.send).toHaveBeenCalledWith(
        deadLetter(invalid.value, expect.any(String)),
      );
    },
  );

  it('subscribes to the registered topics', async () => {
    const service = build();

    service.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);

    expect(kafka.consumer.subscribe).toHaveBeenCalledWith({
      topics: ['event-created'],
      fromBeginning: true,
    });
    await service.onModuleDestroy();
  });

  it('tries again when the broker is not reachable', async () => {
    kafka.consumer.connect.mockRejectedValueOnce(new Error('refused'));
    kafka.consumer.disconnect.mockResolvedValue(undefined);
    const service = build();

    service.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(5000);

    expect(kafka.consumer.connect).toHaveBeenCalledTimes(2);
    expect(kafka.consumer.run).toHaveBeenCalledTimes(1);
    await service.onModuleDestroy();
  });

  it('does not connect when reading is switched off', async () => {
    build({ KAFKA_CONSUMER_ENABLED: 'false' }).onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);

    expect(kafka.consumer.connect).not.toHaveBeenCalled();
  });
});
