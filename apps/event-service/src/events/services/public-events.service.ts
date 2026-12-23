import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '@app/auth';
import { decodeCursor, encodeCursor } from '../../common/cursor.js';
import { ListPublicEventsDto } from '../dto/list-public-events.dto.js';
import { Event, ReviewStatus } from '../entities/event.entity.js';
import { applyPublicEventFilters } from './public-event-filters.js';
import { EventCacheService } from './event-cache.service.js';
import { toPublicEvent } from './public-event.view.js';

@Injectable()
export class PublicEventsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
    private readonly cache: EventCacheService,
  ) {}

  list(filters: ListPublicEventsDto) {
    return this.cache.list(filters, () => this.loadList(filters));
  }

  findOne(id: string, user?: AuthUser) {
    if (user?.role === 'ADMIN' || user?.role === 'ORGANIZER') {
      return this.loadOne(id, user);
    }
    return this.cache.detail(id, () => this.loadOne(id));
  }

  private async loadList(filters: ListPublicEventsDto) {
    const { cursor, limit } = filters;
    const query = this.withRelations()
      .where('event.reviewStatus = :status', { status: ReviewStatus.APPROVED })
      .andWhere('event.startsAt > :now', { now: new Date() })
      .orderBy('event.startsAt', 'ASC')
      .addOrderBy('event.id', 'ASC')
      .take(limit + 1);
    applyPublicEventFilters(query, filters);
    if (cursor) {
      const { createdAt: startsAt, id } = decodeCursor(cursor);
      query.andWhere('(event.startsAt, event.id) > (:startsAt, :id)', {
        startsAt,
        id,
      });
    }
    const found = await query.getMany();
    const page = found.slice(0, limit);
    const last = page.at(-1);
    const nextCursor =
      found.length > limit && last
        ? encodeCursor({ createdAt: last.startsAt, id: last.id })
        : null;
    return { items: page.map(toPublicEvent), nextCursor };
  }

  private async loadOne(id: string, user?: AuthUser) {
    const event = await this.withRelations()
      .where('event.id = :id', { id })
      .getOne();
    const seesEverything =
      user?.role === 'ADMIN' || user?.id === event?.organizerId;
    if (
      !event ||
      (event.reviewStatus !== ReviewStatus.APPROVED && !seesEverything)
    ) {
      throw new NotFoundException('Event not found');
    }
    return seesEverything ? event : toPublicEvent(event);
  }

  private withRelations() {
    return this.events
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.category', 'category')
      .leftJoinAndSelect('event.address', 'address')
      .leftJoinAndSelect('address.city', 'city')
      .leftJoinAndSelect('city.country', 'country')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType');
  }
}
