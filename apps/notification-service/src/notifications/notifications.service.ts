import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TOPICS, type EventCreatedData } from '@app/contracts';
import { currentCorrelationId } from '@app/observability';
import { encodeCursor, type Cursor } from '../common/cursor.js';
import { Notification, NotificationPriority } from './notification.entity.js';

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

  async addForFollowers(
    { eventId, organizerId, title, startsAt, categoryIds }: EventCreatedData,
    sourceMessageId: string,
  ) {
    await this.notifications.query(
      `INSERT INTO notifications
         (user_id, source_message_id, type, payload, correlation_id, priority)
       SELECT DISTINCT user_id, $1::uuid, $2, $3::jsonb, $4, $5::smallint
       FROM favorite_categories
       WHERE category_id = ANY($6::uuid[]) AND user_id <> $7::uuid
       ON CONFLICT (source_message_id, user_id) DO NOTHING`,
      [
        sourceMessageId,
        TOPICS.eventCreated,
        JSON.stringify({ eventId, title, startsAt }),
        currentCorrelationId() ?? null,
        NotificationPriority.BULK,
        categoryIds ?? [],
        organizerId,
      ],
    );
  }
}
