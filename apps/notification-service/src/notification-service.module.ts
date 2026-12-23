import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';

@Module({
  imports: [DatabaseModule.forService('NOTIFICATION_DB_URL')],
})
export class NotificationServiceModule {}
