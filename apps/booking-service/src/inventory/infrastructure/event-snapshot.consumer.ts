import { Injectable, OnModuleInit } from '@nestjs/common';
import { TOPICS } from '@app/contracts';
import { KafkaConsumerService } from '@app/messaging';
import { SyncInventory } from '../application/sync-inventory.js';

@Injectable()
export class EventSnapshotConsumer implements OnModuleInit {
  constructor(
    private readonly consumer: KafkaConsumerService,
    private readonly syncInventory: SyncInventory,
  ) {}

  onModuleInit() {
    for (const topic of [TOPICS.eventCreated, TOPICS.eventUpdated] as const) {
      this.consumer.register(topic, (event) =>
        this.syncInventory.execute(event),
      );
    }
  }
}
