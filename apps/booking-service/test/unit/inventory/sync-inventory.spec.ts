import { describe, expect, it, vi } from 'vitest';
import { SyncInventory } from '../../../src/inventory/application/sync-inventory.js';
import type { TicketInventory } from '../../../src/inventory/domain/ticket-inventory.js';
import type { TicketInventoryRepository } from '../../../src/inventory/domain/ticket-inventory.repository.js';

describe('SyncInventory', () => {
  it('turns an event message into one inventory per ticket type', async () => {
    const applySnapshot = vi.fn();
    const sync = new SyncInventory({
      applySnapshot,
    } as unknown as TicketInventoryRepository);

    await sync.execute({
      eventId: 'event-1',
      organizerId: 'organizer-1',
      title: 'Concert',
      startsAt: '2027-07-10T20:00:00.000Z',
      version: 2,
      ticketTypes: [
        { id: 'type-1', name: 'VIP', price: '80.00', quantity: 100 },
      ],
    });

    const [eventId, version, inventories] = applySnapshot.mock.calls[0] as [
      string,
      number,
      TicketInventory[],
    ];
    expect([eventId, version]).toEqual(['event-1', 2]);
    expect(inventories.map((inventory) => inventory.toState())).toEqual([
      {
        ticketTypeId: 'type-1',
        eventId: 'event-1',
        organizerId: 'organizer-1',
        eventTitle: 'Concert',
        name: 'VIP',
        price: '80.00',
        total: 100,
        available: 100,
        startsAt: new Date('2027-07-10T20:00:00Z'),
        status: 'OPEN',
        eventVersion: 2,
      },
    ]);
  });
});
