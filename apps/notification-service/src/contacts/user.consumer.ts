import { Injectable, OnModuleInit } from '@nestjs/common';
import { TOPICS } from '@app/contracts';
import { KafkaConsumerService } from '@app/messaging';
import { ContactsService } from './contacts.service.js';

@Injectable()
export class UserConsumer implements OnModuleInit {
  constructor(
    private readonly consumer: KafkaConsumerService,
    private readonly contacts: ContactsService,
  ) {}

  onModuleInit() {
    for (const topic of [TOPICS.userRegistered, TOPICS.userUpdated]) {
      this.consumer.register(topic, (user, { occurredAt }) =>
        this.contacts.save(user, new Date(occurredAt)),
      );
    }
  }
}
