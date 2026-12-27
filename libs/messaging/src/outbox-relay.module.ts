import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventPublisher } from './event-publisher.js';
import { KafkaEventPublisher } from './kafka-event-publisher.js';
import { KafkaHealthService } from './kafka-health.service.js';
import { OutboxMetricsService } from './outbox-metrics.service.js';
import { OutboxMessage } from './outbox-message.entity.js';
import { OutboxRelayService } from './outbox-relay.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([OutboxMessage])],
  providers: [
    { provide: EventPublisher, useClass: KafkaEventPublisher },
    OutboxRelayService,
    OutboxMetricsService,
    KafkaHealthService,
  ],
})
export class OutboxRelayModule {}
