import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, logLevel, Partitioners, type Producer } from 'kafkajs';
import { EventPublisher, type OutgoingMessage } from './event-publisher.js';

@Injectable()
export class KafkaEventPublisher
  extends EventPublisher
  implements OnApplicationShutdown
{
  private readonly producer: Producer;
  private connection?: Promise<void>;

  constructor(config: ConfigService) {
    super();
    const kafka = new Kafka({
      clientId: 'ticket-system',
      brokers: config.get('KAFKA_BROKERS', 'localhost:9092').split(','),
      logLevel: logLevel.NOTHING,
      retry: { retries: 2 },
    });
    this.producer = kafka.producer({
      createPartitioner: Partitioners.DefaultPartitioner,
    });
  }

  async publish(messages: OutgoingMessage[]) {
    await this.connect();
    const topics = new Set(messages.map(({ topic }) => topic));
    await this.producer.sendBatch({
      topicMessages: [...topics].map((topic) => ({
        topic,
        messages: messages
          .filter((message) => message.topic === topic)
          .map(({ key, envelope }) => ({
            key,
            value: JSON.stringify(envelope),
          })),
      })),
    });
  }

  async onApplicationShutdown() {
    await this.producer.disconnect();
  }

  private connect() {
    this.connection ??= this.producer.connect().catch((error: unknown) => {
      this.connection = undefined;
      throw error;
    });
    return this.connection;
  }
}
