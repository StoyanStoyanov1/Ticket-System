import { Injectable, OnModuleInit } from '@nestjs/common';
import { TOPICS } from '@app/contracts';
import { KafkaConsumerService } from '@app/messaging';
import { CloseEvent } from '../application/close-event.js';

@Injectable()
export class EventDeletedConsumer implements OnModuleInit {
  constructor(
    private readonly consumer: KafkaConsumerService,
    private readonly closeEvent: CloseEvent,
  ) {}

  onModuleInit() {
    this.consumer.register(TOPICS.eventDeleted, (event) =>
      this.closeEvent.execute(event),
    );
  }
}
