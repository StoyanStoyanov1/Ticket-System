import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import { KafkaConsumerModule } from '@app/messaging';
import { ContactsModule } from './contacts/contacts.module.js';
import { CreateContacts1798105000000 } from './migrations/1798105000000-create-contacts.js';

@Module({
  imports: [
    DatabaseModule.forService('NOTIFICATION_DB_URL', [
      CreateContacts1798105000000,
    ]),
    KafkaConsumerModule.forGroup('notification-service'),
    ContactsModule,
  ],
})
export class NotificationServiceModule {}
