import { describe, expect, it, vi } from 'vitest';
import { GetAvailability } from '../../../src/inventory/application/get-availability.js';
import {
  InventoryStatus,
  TicketInventory,
} from '../../../src/inventory/domain/ticket-inventory.js';
import type { TicketInventoryRepository } from '../../../src/inventory/domain/ticket-inventory.repository.js';

describe('GetAvailability', () => {
  const startsAt = new Date('2027-07-10T20:00:00Z');
  const inventory = (name: string, status: InventoryStatus) =>
    TicketInventory.restore({
      ticketTypeId: name,
      eventId: 'event-1',
      organizerId: 'organizer-1',
      eventTitle: status === InventoryStatus.OPEN ? 'Festival' : 'Concert',
      name,
      price: '10.00',
      total: 10,
      available: 4,
      startsAt,
      status,
      eventVersion: 2,
    });
  const build = (found: TicketInventory[]) =>
    new GetAvailability({
      findByEvent: vi.fn().mockResolvedValue(found),
    } as unknown as TicketInventoryRepository);

  it('returns nothing for an unknown event', async () => {
    expect(await build([]).execute('event-1')).toBeNull();
  });

  it('lists only the open ticket types', async () => {
    const service = build([
      inventory('Normal', InventoryStatus.CLOSED),
      inventory('VIP', InventoryStatus.OPEN),
    ]);

    expect(await service.execute('event-1')).toEqual({
      eventId: 'event-1',
      title: 'Festival',
      startsAt,
      ticketTypes: [{ id: 'VIP', name: 'VIP', price: '10.00', available: 4 }],
    });
  });

  it('has an empty list when every type is closed', async () => {
    const service = build([inventory('Normal', InventoryStatus.CLOSED)]);

    expect(await service.execute('event-1')).toMatchObject({
      title: 'Concert',
      ticketTypes: [],
    });
  });
});
