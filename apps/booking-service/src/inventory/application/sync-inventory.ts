import { Injectable } from '@nestjs/common';
import type { EventUpdatedData } from '@app/contracts';
import { TicketInventory } from '../domain/ticket-inventory.js';
import { TicketInventoryRepository } from '../domain/ticket-inventory.repository.js';

@Injectable()
export class SyncInventory {
  constructor(private readonly inventories: TicketInventoryRepository) {}

  execute(event: EventUpdatedData) {
    return this.inventories.applySnapshot(
      event.eventId,
      event.version,
      event.ticketTypes.map(({ id, name, price, quantity }) =>
        TicketInventory.open({
          ticketTypeId: id,
          eventId: event.eventId,
          organizerId: event.organizerId,
          eventTitle: event.title,
          name,
          price,
          total: quantity,
          startsAt: new Date(event.startsAt),
          eventVersion: event.version,
        }),
      ),
    );
  }
}
