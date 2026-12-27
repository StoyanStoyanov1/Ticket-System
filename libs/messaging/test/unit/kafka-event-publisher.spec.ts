import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KafkaEventPublisher } from '../../src/kafka-event-publisher.js';

const producer = vi.hoisted(() => ({
  connect: vi.fn(),
  sendBatch: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('kafkajs', () => ({
  Kafka: vi.fn(function () {
    return { producer: () => producer };
  }),
  Partitioners: {},
  logLevel: {},
}));

describe('KafkaEventPublisher', () => {
  const message = (topic: string, key: string) => ({
    topic,
    key,
    envelope: { messageId: key, occurredAt: 'now', data: {} },
  });
  let publisher: KafkaEventPublisher;

  beforeEach(() => {
    vi.clearAllMocks();
    producer.connect.mockResolvedValue(undefined);
    publisher = new KafkaEventPublisher(new ConfigService());
  });

  it('groups the messages by topic and keeps their order', async () => {
    await publisher.publish([
      message('event-created', 'a'),
      message('event-updated', 'b'),
      message('event-created', 'c'),
    ]);

    const [{ topicMessages }] = producer.sendBatch.mock.calls[0];
    expect(
      topicMessages.map(
        (group: { topic: string; messages: { key: string }[] }) => [
          group.topic,
          group.messages.map(({ key }) => key),
        ],
      ),
    ).toEqual([
      ['event-created', ['a', 'c']],
      ['event-updated', ['b']],
    ]);
    expect(JSON.parse(topicMessages[0].messages[0].value)).toEqual(
      message('event-created', 'a').envelope,
    );
  });

  it('connects once', async () => {
    await publisher.publish([message('event-created', 'a')]);
    await publisher.publish([message('event-created', 'b')]);

    expect(producer.connect).toHaveBeenCalledOnce();
  });

  it('connects again after a failed connection', async () => {
    producer.connect.mockRejectedValueOnce(new Error('down'));

    await expect(
      publisher.publish([message('event-created', 'a')]),
    ).rejects.toThrow('down');
    await publisher.publish([message('event-created', 'a')]);

    expect(producer.connect).toHaveBeenCalledTimes(2);
    expect(producer.sendBatch).toHaveBeenCalledOnce();
  });
});
