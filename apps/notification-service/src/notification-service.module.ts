import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import { KafkaConsumerModule } from '@app/messaging';
import { ContactsModule } from './contacts/contacts.module.js';
import { PreferencesModule } from './preferences/preferences.module.js';
import { DeliveryModule } from './delivery/delivery.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { CreateNotifications1798112000000 } from './migrations/1798112000000-create-notifications.js';
import { AddNotificationCorrelationId1798201000000 } from './migrations/1798201000000-add-notification-correlation-id.js';
import { CreateContacts1798105000000 } from './migrations/1798105000000-create-contacts.js';
import { CreateFavoriteCategories1798208000000 } from './migrations/1798208000000-create-favorite-categories.js';
import { AddNotificationPriority1798215000000 } from './migrations/1798215000000-add-notification-priority.js';
import { RenameFavoriteCategoriesToUserPreferences1798220000000 } from './migrations/1798220000000-rename-favorite-categories-to-user-preferences.js';

@Module({
  imports: [
    DatabaseModule.forService('NOTIFICATION_DB_URL', [
      CreateContacts1798105000000,
      CreateNotifications1798112000000,
      AddNotificationCorrelationId1798201000000,
      CreateFavoriteCategories1798208000000,
      AddNotificationPriority1798215000000,
      RenameFavoriteCategoriesToUserPreferences1798220000000,
    ]),
    KafkaConsumerModule.forGroup('notification-service'),
    ContactsModule,
    PreferencesModule,
    NotificationsModule,
    DeliveryModule,
  ],
})
export class NotificationServiceModule {}
