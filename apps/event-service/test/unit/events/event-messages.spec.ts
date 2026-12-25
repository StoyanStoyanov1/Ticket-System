import { describe, expect, it } from 'vitest';
import type { Event } from '../../../src/events/entities/event.entity.js';
import {
  toEventCreatedMessage,
  toEventUpdatedMessage,
} from '../../../src/events/services/event-messages.js';

describe('event messages', () => {
  const event = {
    id: 'event-1',
    organizerId: 'organizer-1',
    title: 'Concert',
    description: 'Open air',
    startsAt: new Date('2027-07-10T20:00:00Z'),
    version: 2,
    ticketTypes: [
      {
        id: 'type-1',
        eventId: 'event-1',
        name: 'VIP',
        price: '80.00',
        initialQuantity: 100,
      },
    ],
  } as unknown as Event;
  const updated = {
    eventId: 'event-1',
    organizerId: 'organizer-1',
    title: 'Concert',
    startsAt: '2027-07-10T20:00:00.000Z',
    ticketTypes: [{ id: 'type-1', name: 'VIP', price: '80.00', quantity: 100 }],
    version: 2,
  };

  it('describes a change without internal fields', () => {
    expect(toEventUpdatedMessage(event)).toEqual(updated);
  });

  it('adds the categories to a new event', () => {
    expect(toEventCreatedMessage(event, ['rock', 'music'])).toEqual({
      ...updated,
      categoryIds: ['rock', 'music'],
    });
  });
});
