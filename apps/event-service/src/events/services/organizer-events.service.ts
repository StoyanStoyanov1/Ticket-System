import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { decodeCursor, encodeCursor } from '../../common/cursor.js';
import { CursorPageDto } from '../dto/cursor-page.dto.js';
import { Event } from '../entities/event.entity.js';

@Injectable()
export class OrganizerEventsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
  ) {}

  async list({ cursor, limit }: CursorPageDto, organizerId: string) {
    const query = this.events
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.category', 'category')
      .leftJoinAndSelect('event.address', 'address')
      .leftJoinAndSelect('address.city', 'city')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType')
      .where('event.organizerId = :organizerId', { organizerId })
      .orderBy('event.createdAt', 'DESC')
      .addOrderBy('event.id', 'DESC')
      .take(limit + 1);
    if (cursor) {
      query.andWhere(
        '(event.createdAt, event.id) < (:createdAt, :id)',
        decodeCursor(cursor),
      );
    }
    const found = await query.getMany();
    const items = found.slice(0, limit);
    const last = items.at(-1);
    const nextCursor = found.length > limit && last ? encodeCursor(last) : null;
    return { items, nextCursor };
  }
}
