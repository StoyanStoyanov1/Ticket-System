import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MetricsService } from '@app/observability';
import { Notification, NotificationStatus } from './notification.entity.js';

const UNSENT = [NotificationStatus.PENDING, NotificationStatus.FAILED];

@Injectable()
export class NotificationMetricsService implements OnModuleInit {
  constructor(
    @InjectRepository(Notification)
    private readonly notifications: Repository<Notification>,
    private readonly metrics: MetricsService,
  ) {}

  onModuleInit() {
    this.metrics.gauge(
      'notifications_unsent',
      'Notifications that have not been sent, by status',
      ['status'],
      () =>
        Promise.all(
          UNSENT.map(async (status) => ({
            labels: { status },
            value: await this.notifications.countBy({ status }),
          })),
        ),
    );
  }
}
