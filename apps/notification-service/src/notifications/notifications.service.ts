import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { currentCorrelationId } from '@app/observability';
import { encodeCursor, type Cursor } from '../common/cursor.js';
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

  async list(userId: string, limit: number, after?: Cursor) {
    const query = this.notifications
      .createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId })
      .orderBy('notification.createdAt', 'DESC')
      .addOrderBy('notification.id', 'DESC')
      .take(limit + 1);
    if (after) {
      query.andWhere(
        '(notification.createdAt, notification.id) < (:createdAt, :id)',
        after,
      );
    }
    const found = await query.getMany();
    const items = found.slice(0, limit);
    const last = items.at(-1);
    return {
      items: items.map(({ id, type, status, payload, createdAt, sentAt }) => ({
        id,
        type,
        status,
        payload,
        createdAt,
        sentAt,
      })),
      nextCursor: found.length > limit && last ? encodeCursor(last) : null,
    };
  }

  async add(notification: NewNotification) {
    await this.notifications
      .createQueryBuilder()
      .insert()
      .values({ ...notification, correlationId: currentCorrelationId() })
      .orIgnore()
      .execute();
  }
}
