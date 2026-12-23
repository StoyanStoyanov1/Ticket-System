import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TOPICS } from '@app/contracts';
import { OutboxService } from '@app/messaging';
import { EntityManager, Repository } from 'typeorm';
import { decodeCursor, encodeCursor } from '../../common/cursor.js';
import { ListChangeRequestsDto } from '../dto/list-change-requests.dto.js';
import {
  ChangeRequestStatus,
  EventChangeRequest,
} from '../entities/event-change-request.entity.js';
import { Event } from '../entities/event.entity.js';
import { applyEventChanges } from './apply-event-changes.js';
import { EventCacheService } from './event-cache.service.js';
import { toEventUpdatedMessage } from './event-messages.js';
import { ensureValidDetails } from './event-rules.js';
import { planTicketTypeChanges } from './ticket-type-changes.js';

type Review = Pick<EventChangeRequest, 'status' | 'reviewedBy'> &
  Partial<Pick<EventChangeRequest, 'rejectReason'>>;

@Injectable()
export class AdminChangeRequestsService {
  constructor(
    @InjectRepository(EventChangeRequest)
    private readonly requests: Repository<EventChangeRequest>,
    private readonly cache: EventCacheService,
    private readonly outbox: OutboxService,
  ) {}

  async list({ status, cursor, limit }: ListChangeRequestsDto) {
    const query = this.requests
      .createQueryBuilder('request')
      .innerJoinAndSelect('request.event', 'event')
      .leftJoinAndSelect('event.address', 'address')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType')
      .where('request.status = :status', { status })
      .orderBy('request.createdAt', 'ASC')
      .addOrderBy('request.id', 'ASC')
      .take(limit + 1);
    if (cursor) {
      query.andWhere(
        '(request.createdAt, request.id) > (:createdAt, :id)',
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
    const event = await this.requests.manager.transaction(async (manager) => {
      const { eventId, changes } = await this.review(manager, id, {
        status: ChangeRequestStatus.APPROVED,
        reviewedBy: adminId,
      });
      const event = await manager.findOne(Event, {
        where: { id: eventId },
        relations: { ticketTypes: true },
      });
      if (!event) {
        throw new ConflictException('The event has been removed');
      }
      await ensureValidDetails(manager, changes);
      const { removedIds } = planTicketTypeChanges(
        event.ticketTypes,
        changes.ticketTypes,
      );
      await applyEventChanges(manager, event, changes, removedIds, {
        reviewedBy: adminId,
      });
      const updated = await manager.findOneOrFail(Event, {
        where: { id: eventId },
        relations: { address: true, ticketTypes: true },
      });
      await this.outbox.add(
        manager,
        TOPICS.eventUpdated,
        eventId,
        toEventUpdatedMessage(updated),
      );
      return updated;
    });
    await this.cache.invalidate(event.id);
    return event;
  }

  reject(id: string, adminId: string, reason: string) {
    return this.requests.manager.transaction((manager) =>
      this.review(manager, id, {
        status: ChangeRequestStatus.REJECTED,
        reviewedBy: adminId,
        rejectReason: reason,
      }),
    );
  }

  private async review(manager: EntityManager, id: string, review: Review) {
    const { affected } = await manager.update(
      EventChangeRequest,
      { id, status: ChangeRequestStatus.PENDING },
      { ...review, reviewedAt: new Date() },
    );
    const request = await manager.findOneBy(EventChangeRequest, { id });
    if (!request) {
      throw new NotFoundException('Change request not found');
    }
    if (!affected) {
      throw new ConflictException('Change request is already reviewed');
    }
    return request;
  }
}
