import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { NotificationsController } from './notifications.controller.js';
import { Notification } from './notification.entity.js';
import { NotificationConsumer } from './notification.consumer.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationMetricsService } from './notification-metrics.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Notification]), JwtAuthModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationConsumer,
    NotificationMetricsService,
  ],
})
export class NotificationsModule {}
