import type { TicketInventory } from './ticket-inventory.js';

export abstract class TicketInventoryRepository {
  abstract findByEvent(eventId: string): Promise<TicketInventory[]>;

  abstract applySnapshot(
    eventId: string,
    version: number,
    inventories: TicketInventory[],
  ): Promise<void>;
}
