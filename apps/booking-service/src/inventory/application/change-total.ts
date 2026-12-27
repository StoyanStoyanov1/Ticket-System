import { Injectable } from '@nestjs/common';
import { TicketInventoryRepository } from '../domain/ticket-inventory.repository.js';

@Injectable()
export class ChangeTotal {
  constructor(private readonly inventories: TicketInventoryRepository) {}

  execute(ticketTypeId: string, organizerId: string, total: number) {
    return this.inventories.changeTotal(ticketTypeId, organizerId, total);
  }
}
