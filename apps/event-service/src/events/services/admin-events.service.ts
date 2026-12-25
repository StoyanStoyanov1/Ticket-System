import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TOPICS } from '@app/contracts';
import { OutboxService } from '@app/messaging';
import { IsNull, Repository, EntityManager } from 'typeorm';
import { decodeCursor, encodeCursor } from '../../common/cursor.js';
import { ListEventsDto } from '../dto/list-events.dto.js';
import { Event, ReviewStatus } from '../entities/event.entity.js';
import { EventCacheService } from './event-cache.service.js';
import { toEventCreatedMessage } from './event-messages.js';

type Review = Pick<Event, 'reviewStatus' | 'reviewedBy'> &
  Partial<Pick<Event, 'rejectReason'>>;

@Injectable()
export class AdminEventsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
    private readonly cache: EventCacheService,
    private readonly outbox: OutboxService,
  ) {}

  async list({ status, cursor, limit }: ListEventsDto) {
    const query = this.events
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.category', 'category')
      .leftJoinAndSelect('event.address', 'address')
      .leftJoinAndSelect('address.city', 'city')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType')
      .where('event.reviewStatus = :status', { status })
      .orderBy('event.createdAt', 'ASC')
      .addOrderBy('event.id', 'ASC')
      .take(limit + 1);
    if (cursor) {
      query.andWhere(
        '(event.createdAt, event.id) > (:createdAt, :id)',
        decodeCursor(cursor),
      );
    }
    const found = await query.getMany();
    const items = found.slice(0, limit);
    const nextCursor =
      found.length > limit ? encodeCursor(items[items.length - 1]) : null;
    return { items, nextCursor };
  }

  async approve(id: string, adminId: string) {
    const event = await this.decide(id, {
      reviewStatus: ReviewStatus.APPROVED,
      reviewedBy: adminId,
    });
    await this.cache.invalidate(id);
    return event;
  }

  reject(id: string, adminId: string, reason: string) {
    return this.decide(id, {
      reviewStatus: ReviewStatus.REJECTED,
      reviewedBy: adminId,
      rejectReason: reason,
    });
  }

  private decide(id: string, review: Review) {
    return this.events.manager.transaction(async (manager) => {
      const event = await this.review(manager.getRepository(Event), id, review);
      await this.outbox.add(manager, TOPICS.eventReviewed, event.id, {
        eventId: event.id,
        organizerId: event.organizerId,
        title: event.title,
        decision:
          review.reviewStatus === ReviewStatus.APPROVED
            ? 'APPROVED'
            : 'REJECTED',
        reason: review.rejectReason ?? null,
      });
      if (review.reviewStatus === ReviewStatus.APPROVED) {
        await this.outbox.add(
          manager,
          TOPICS.eventCreated,
          event.id,
          toEventCreatedMessage(
            event,
            await this.categoryPath(manager, event.categoryId),
          ),
        );
      }
      return event;
    });
  }

  private async categoryPath(manager: EntityManager, categoryId: string) {
    const rows = await manager.query<{ id: string }[]>(
      `WITH RECURSIVE path AS (
         SELECT id, parent_id FROM categories WHERE id = $1
         UNION
         SELECT c.id, c.parent_id FROM categories c
         JOIN path ON c.id = path.parent_id
       )
       SELECT id FROM path`,
      [categoryId],
    );
    return rows.map(({ id }) => id);
  }

  private async review(events: Repository<Event>, id: string, review: Review) {
    const { affected } = await events.update(
      { id, reviewStatus: ReviewStatus.PENDING, deletedAt: IsNull() },
      review,
    );
    const event = await events.findOne({
      where: { id },
      relations: { address: true, ticketTypes: true },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    if (!affected) {
      throw new ConflictException('Event is not waiting for review');
    }
    return event;
  }
}
