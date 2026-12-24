import type { TicketInventory } from './ticket-inventory.js';

export abstract class TicketInventoryRepository {
  abstract findByEvent(eventId: string): Promise<TicketInventory[]>;

  abstract changeTotal(
    ticketTypeId: string,
    organizerId: string,
    total: number,
  ): Promise<{ ticketTypeId: string; total: number; available: number }>;

  abstract applySnapshot(
    eventId: string,
    version: number,
    inventories: TicketInventory[],
  ): Promise<void>;
}
