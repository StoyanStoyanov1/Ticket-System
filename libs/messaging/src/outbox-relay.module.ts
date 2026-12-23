import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventPublisher } from './event-publisher.js';
import { KafkaEventPublisher } from './kafka-event-publisher.js';
import { OutboxMessage } from './outbox-message.entity.js';
import { OutboxRelayService } from './outbox-relay.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([OutboxMessage])],
  providers: [
    { provide: EventPublisher, useClass: KafkaEventPublisher },
    OutboxRelayService,
  ],
})
export class OutboxRelayModule {}
