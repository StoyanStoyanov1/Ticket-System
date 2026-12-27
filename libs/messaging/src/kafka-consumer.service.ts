import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Kafka,
  logLevel,
  Partitioners,
  type Consumer,
  type Producer,
} from 'kafkajs';
import type { EventEnvelope, MessageData } from '@app/contracts';
import { runWithCorrelationId } from '@app/observability';
import { isTransientError } from './is-transient-error.js';

export const CONSUMER_GROUP_ID = Symbol('CONSUMER_GROUP_ID');

const RETRY_DELAYS_MS = [1000, 5000];
const OUTAGE_DELAY_MS = 10_000;
const RECONNECT_DELAY_MS = 5000;

export type MessageMeta = Omit<EventEnvelope<unknown>, 'data'>;

type Envelope = EventEnvelope<never>;

type Handler = (data: never, meta: MessageMeta) => Promise<unknown>;

export interface ReceivedMessage {
  key: Buffer | null;
  value: Buffer | null;
}

@Injectable()
export class KafkaConsumerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly handlers = new Map<string, Handler>();
  private readonly kafka: Kafka;
  private readonly deadLetters: Producer;
  private consumer?: Consumer;
  private timer?: NodeJS.Timeout;
  private stopped = false;
  private failing = false;

  constructor(
    private readonly config: ConfigService,
    @Inject(CONSUMER_GROUP_ID) private readonly groupId: string,
  ) {
    this.kafka = new Kafka({
      clientId: groupId,
      brokers: config.get('KAFKA_BROKERS', 'localhost:9092').split(','),
      logLevel: logLevel.NOTHING,
      retry: { retries: 2 },
    });
    this.deadLetters = this.kafka.producer({
      createPartitioner: Partitioners.DefaultPartitioner,
    });
  }

  register<T extends keyof MessageData>(
    topic: T,
    handler: (data: MessageData[T], meta: MessageMeta) => Promise<unknown>,
  ) {
    this.handlers.set(topic, handler);
  }

  onApplicationBootstrap() {
    const enabled = this.config.get('KAFKA_CONSUMER_ENABLED') !== 'false';
    if (enabled && this.handlers.size) {
      void this.start();
    }
  }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.consumer?.disconnect();
    await this.deadLetters.disconnect();
  }

  async process(
    topic: string,
    message: ReceivedMessage,
    heartbeat: () => Promise<void>,
  ) {
    const handler = this.handlers.get(topic);
    if (!handler) {
      return;
    }
    let envelope: Envelope;
    try {
      envelope = this.parse(message.value);
    } catch (error) {
      await this.sendToDeadLetters(topic, message, error as Error);
      return;
    }
    const { data, ...meta } = envelope;
    await runWithCorrelationId(meta.correlationId ?? meta.messageId, () =>
      this.handle(topic, message, () => handler(data, meta), heartbeat),
    );
  }

  private async handle(
    topic: string,
    message: ReceivedMessage,
    work: () => Promise<unknown>,
    heartbeat: () => Promise<void>,
  ) {
    let attempt = 0;
    let waiting = false;
    for (;;) {
      try {
        await work();
        this.logger.log(`Handled ${topic}`);
        return;
      } catch (error) {
        const transient = isTransientError(error);
        if (!transient && attempt === RETRY_DELAYS_MS.length) {
          await this.sendToDeadLetters(topic, message, error as Error);
          return;
        }
        if (transient && !waiting) {
          waiting = true;
          this.logger.warn(
            `Waiting to handle ${topic}: ${(error as Error).message}`,
          );
        }
        const delay = transient ? OUTAGE_DELAY_MS : RETRY_DELAYS_MS[attempt++];
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (this.stopped) {
          throw error;
        }
        await heartbeat();
      }
    }
  }

  private parse(value: Buffer | null) {
    const envelope = JSON.parse(value?.toString() ?? '') as
      (MessageMeta & { data?: never }) | null;
    if (!envelope?.data) {
      throw new Error('The message has no data');
    }
    return envelope as Envelope;
  }

  private async sendToDeadLetters(
    topic: string,
    { key, value }: ReceivedMessage,
    error: Error,
  ) {
    await this.deadLetters.connect();
    await this.deadLetters.send({
      topic: `${topic}.dlq`,
      messages: [{ key, value, headers: { error: error.message } }],
    });
    this.logger.error(
      `A message from ${topic} was moved to the DLQ: ${error.message}`,
    );
  }

  private async start() {
    const consumer = this.kafka.consumer({ groupId: this.groupId });
    this.consumer = consumer;
    consumer.on(consumer.events.CRASH, ({ payload }) => {
      if (!payload.restart) {
        void this.restart(payload.error);
      }
    });
    try {
      await consumer.connect();
      await consumer.subscribe({
        topics: [...this.handlers.keys()],
        fromBeginning: true,
      });
      await consumer.run({
        eachMessage: (payload) =>
          this.process(payload.topic, payload.message, () =>
            payload.heartbeat(),
          ),
      });
      this.failing = false;
      this.logger.log(`Reading ${[...this.handlers.keys()].join(', ')}`);
    } catch (error) {
      await this.restart(error as Error);
    }
  }

  private async restart(error: Error) {
    if (!this.failing) {
      this.failing = true;
      this.logger.warn(`Kafka messages are not being read: ${error.message}`);
    }
    await this.consumer?.disconnect().catch(() => null);
    if (!this.stopped) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => void this.start(), RECONNECT_DELAY_MS);
    }
  }
}
