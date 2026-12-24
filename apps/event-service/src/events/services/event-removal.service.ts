import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { TOPICS } from '@app/contracts';
import { OutboxService } from '@app/messaging';
import { DataSource } from 'typeorm';
import { Event } from '../entities/event.entity.js';
import { EventCacheService } from './event-cache.service.js';

@Injectable()
export class EventRemovalService {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly cache: EventCacheService,
    private readonly outbox: OutboxService,
  ) {}

  cancel(id: string, organizerId: string, reason: string) {
    return this.remove(id, reason, 'ORGANIZER', (event) => {
      if (event.organizerId !== organizerId) {
        throw new ForbiddenException('The event is not yours');
      }
      if (event.startsAt <= new Date()) {
        throw new ConflictException('The event has already passed');
      }
    });
  }

  takeDown(id: string, reason: string) {
    return this.remove(id, reason, 'ADMIN');
  }

  private async remove(
    id: string,
    reason: string,
    removedBy: 'ORGANIZER' | 'ADMIN',
    ensureAllowed?: (event: Event) => void,
  ) {
    await this.database.transaction(async (manager) => {
      const event = await manager.findOne(Event, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!event) {
        throw new NotFoundException('Event not found');
      }
      ensureAllowed?.(event);
      await manager.update(
        Event,
        { id },
        { removedReason: reason, deletedAt: new Date() },
      );
      await this.outbox.add(manager, TOPICS.eventDeleted, event.id, {
        eventId: event.id,
        organizerId: event.organizerId,
        title: event.title,
        startsAt: event.startsAt.toISOString(),
        reason,
        removedBy,
      });
    });
    await this.cache.invalidate(id);
  }
}
