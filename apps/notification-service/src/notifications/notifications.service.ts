import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './notification.entity.js';

export type NewNotification = Pick<
  Notification,
  'userId' | 'sourceMessageId' | 'type' | 'payload'
>;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notifications: Repository<Notification>,
  ) {}

  async add(notification: NewNotification) {
    await this.notifications
      .createQueryBuilder()
      .insert()
      .values(notification)
      .orIgnore()
      .execute();
  }
}
