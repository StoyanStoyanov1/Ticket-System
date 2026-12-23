import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/is-unique-violation.js';
import { Address } from '../../locations/entities/address.entity.js';
import { UpdateEventDto } from '../dto/update-event.dto.js';
import {
  EventChangeRequest,
  type EventChanges,
} from '../entities/event-change-request.entity.js';
import { Event, ReviewStatus } from '../entities/event.entity.js';
import { TicketType } from '../entities/ticket-type.entity.js';
import { ensureValidDetails } from './event-rules.js';
import { planTicketTypeChanges } from './ticket-type-changes.js';

const STALE_VERSION = 'The event was changed in the meantime';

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
        await this.apply(manager, event, changes, removedIds);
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

  private async apply(
    manager: EntityManager,
    event: Event,
    changes: EventChanges,
    removedIds: string[],
  ) {
    const { affected } = await manager.update(
      Event,
      { id: event.id, version: event.version },
      {
        title: changes.title,
        description: changes.description,
        startsAt: new Date(changes.startsAt),
        categoryId: changes.categoryId,
        reviewStatus: ReviewStatus.PENDING,
        reviewedBy: null,
        rejectReason: null,
      },
    );
    if (!affected) {
      throw new ConflictException(STALE_VERSION);
    }
    await manager.update(Address, { id: event.addressId }, changes.address);
    if (removedIds.length) {
      await manager.delete(TicketType, { id: In(removedIds) });
    }
    for (const { id } of changes.ticketTypes) {
      if (id) {
        await manager.update(TicketType, { id }, { name: id });
      }
    }
    for (const { id, name, price, quantity } of changes.ticketTypes) {
      const values = { name, price: price.toFixed(2) };
      if (id) {
        await manager.update(TicketType, { id }, values);
      } else {
        await manager.insert(TicketType, {
          ...values,
          eventId: event.id,
          initialQuantity: quantity,
        });
      }
    }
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
