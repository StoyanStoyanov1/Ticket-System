import { ConflictException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Address } from '../../locations/entities/address.entity.js';
import type { EventChanges } from '../entities/event-change-request.entity.js';
import { Event } from '../entities/event.entity.js';
import { TicketType } from '../entities/ticket-type.entity.js';

export const STALE_VERSION = 'The event was changed in the meantime';

type ReviewFields = Partial<
  Pick<Event, 'reviewStatus' | 'reviewedBy' | 'rejectReason'>
>;

export async function applyEventChanges(
  manager: EntityManager,
  event: Event,
  changes: EventChanges,
  removedIds: string[],
  review: ReviewFields,
) {
  const { affected } = await manager.update(
    Event,
    { id: event.id, version: event.version },
    {
      title: changes.title,
      description: changes.description,
      startsAt: new Date(changes.startsAt),
      categoryId: changes.categoryId,
      ...review,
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
