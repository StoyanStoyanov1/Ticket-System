import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, logLevel, type Admin } from 'kafkajs';
import { HealthRegistry } from '@app/observability';

@Injectable()
export class KafkaHealthService implements OnModuleInit, OnModuleDestroy {
  private readonly admin: Admin;
  private connection?: Promise<void>;

  constructor(
    config: ConfigService,
    private readonly health: HealthRegistry,
  ) {
    this.admin = new Kafka({
      clientId: 'health-check',
      brokers: config.get('KAFKA_BROKERS', 'localhost:9092').split(','),
      logLevel: logLevel.NOTHING,
      connectionTimeout: 1000,
      retry: { retries: 0 },
    }).admin();
  }

  onModuleInit() {
    this.health.register('kafka', () => this.ping());
  }

  async onModuleDestroy() {
    await this.admin.disconnect();
  }

  private async ping() {
    this.connection ??= this.admin.connect();
    try {
      await this.connection;
      await this.admin.describeCluster();
    } catch (error) {
      this.connection = undefined;
      await this.admin.disconnect().catch(() => null);
      throw error;
    }
  }
}
