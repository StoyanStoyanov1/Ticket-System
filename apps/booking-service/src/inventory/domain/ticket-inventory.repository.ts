import type { TicketInventory } from './ticket-inventory.js';

export abstract class TicketInventoryRepository {
  abstract findByEvent(eventId: string): Promise<TicketInventory[]>;

  abstract addMissing(inventories: TicketInventory[]): Promise<void>;
}
