import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/is-unique-violation.js';
import { UpdateEventDto } from '../dto/update-event.dto.js';
import {
  EventChangeRequest,
  type EventChanges,
} from '../entities/event-change-request.entity.js';
import { Event, ReviewStatus } from '../entities/event.entity.js';
import { applyEventChanges, STALE_VERSION } from './apply-event-changes.js';
import { ensureValidDetails } from './event-rules.js';
import { planTicketTypeChanges } from './ticket-type-changes.js';

@Injectable()
export class EventEditsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
  ) {}

  edit(id: string, dto: UpdateEventDto, organizerId: string) {
    return this.events.manager.transaction(async (manager) => {
      const event = await manager.findOne(Event, {
        where: { id },
        relations: { ticketTypes: true },
      });
      if (!event) {
        throw new NotFoundException('Event not found');
      }
      if (event.organizerId !== organizerId) {
        throw new ForbiddenException('This event is not yours');
      }
      const { version, ...changes } = dto;
      if (version !== event.version) {
        throw new ConflictException(STALE_VERSION);
      }
      await ensureValidDetails(manager, changes);
      const { removedIds } = planTicketTypeChanges(
        event.ticketTypes,
        changes.ticketTypes,
      );
      if (event.reviewStatus !== ReviewStatus.APPROVED) {
        await applyEventChanges(manager, event, changes, removedIds, {
          reviewStatus: ReviewStatus.PENDING,
          reviewedBy: null,
          rejectReason: null,
        });
        return {
          applied: true,
          result: await manager.findOneOrFail(Event, {
            where: { id },
            relations: { address: true, ticketTypes: true },
          }),
        };
      }
      if (removedIds.length) {
        throw new BadRequestException(
          'Ticket types of an approved event cannot be removed',
        );
      }
      return {
        applied: false,
        result: await this.requestChange(manager, id, changes),
      };
    });
  }

  private async requestChange(
    manager: EntityManager,
    eventId: string,
    changes: EventChanges,
  ) {
    try {
      return await manager.save(
        manager.create(EventChangeRequest, { eventId, changes }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This event already has a change waiting for review',
        );
      }
      throw error;
    }
  }
}
