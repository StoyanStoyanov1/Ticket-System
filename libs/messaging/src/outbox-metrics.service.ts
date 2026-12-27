import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { MetricsService } from '@app/observability';
import { OutboxMessage } from './outbox-message.entity.js';

@Injectable()
export class OutboxMetricsService implements OnModuleInit {
  constructor(
    @InjectRepository(OutboxMessage)
    private readonly messages: Repository<OutboxMessage>,
    private readonly metrics: MetricsService,
  ) {}

  onModuleInit() {
    this.metrics.gauge(
      'outbox_pending_messages',
      'Messages waiting to be published to Kafka',
      [],
      async () => [
        { value: await this.messages.countBy({ publishedAt: IsNull() }) },
      ],
    );
  }
}
