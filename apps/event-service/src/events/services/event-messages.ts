import type { EventCreatedData, EventUpdatedData } from '@app/contracts';
import type { Event } from '../entities/event.entity.js';

export function toEventUpdatedMessage(event: Event): EventUpdatedData {
  return {
    eventId: event.id,
    organizerId: event.organizerId,
    title: event.title,
    startsAt: event.startsAt.toISOString(),
    ticketTypes: event.ticketTypes.map(
      ({ id, name, price, initialQuantity }) => ({
        id,
        name,
        price,
        quantity: initialQuantity,
      }),
    ),
    version: event.version,
  };
}

export function toEventCreatedMessage(
  event: Event,
  categoryIds: string[],
): EventCreatedData {
  return { ...toEventUpdatedMessage(event), categoryIds };
}
