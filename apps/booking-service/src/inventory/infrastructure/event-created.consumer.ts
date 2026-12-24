import { Injectable, OnModuleInit } from '@nestjs/common';
import { TOPICS } from '@app/contracts';
import { KafkaConsumerService } from '@app/messaging';
import { OpenInventory } from '../application/open-inventory.js';

@Injectable()
export class EventCreatedConsumer implements OnModuleInit {
  constructor(
    private readonly consumer: KafkaConsumerService,
    private readonly openInventory: OpenInventory,
  ) {}

  onModuleInit() {
    this.consumer.register(TOPICS.eventCreated, (event) =>
      this.openInventory.execute(event),
    );
  }
}
