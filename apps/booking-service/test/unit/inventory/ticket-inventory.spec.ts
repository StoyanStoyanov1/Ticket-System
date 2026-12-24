import { describe, expect, it } from 'vitest';
import {
  InvalidTicketInventory,
  InventoryStatus,
  TicketInventory,
} from '../../../src/inventory/domain/ticket-inventory.js';

describe('TicketInventory', () => {
  const input = {
    ticketTypeId: 'type-1',
    eventId: 'event-1',
    organizerId: 'organizer-1',
    eventTitle: 'Concert',
    name: 'VIP',
    price: '80.00',
    total: 100,
    startsAt: new Date('2027-07-10T20:00:00Z'),
    eventVersion: 2,
  };
  const state = {
    ...input,
    available: 100,
    status: InventoryStatus.OPEN,
  };

  it('opens with all tickets free', () => {
    expect(TicketInventory.open(input).toState()).toEqual(state);
  });

  it.each([
    ['a negative total', { total: -1, available: 0 }],
    ['a fractional total', { total: 1.5, available: 1 }],
    ['negative free tickets', { available: -1 }],
    ['more free tickets than the total', { available: 101 }],
    ['a negative price', { price: '-1.00' }],
    ['a price that is not a number', { price: 'free' }],
  ])('rejects %s', (_case, change) => {
    expect(() => TicketInventory.restore({ ...state, ...change })).toThrow(
      InvalidTicketInventory,
    );
  });
});
