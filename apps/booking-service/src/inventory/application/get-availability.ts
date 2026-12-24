import { Injectable } from '@nestjs/common';
import { InventoryStatus } from '../domain/ticket-inventory.js';
import { TicketInventoryRepository } from '../domain/ticket-inventory.repository.js';

@Injectable()
export class GetAvailability {
  constructor(private readonly inventories: TicketInventoryRepository) {}

  async execute(eventId: string) {
    const found = await this.inventories.findByEvent(eventId);
    const states = found.map((inventory) => inventory.toState());
    if (!states.length) {
      return null;
    }
    const open = states.filter(({ status }) => status === InventoryStatus.OPEN);
    const { eventTitle, startsAt } = open[0] ?? states[0];
    return {
      eventId,
      title: eventTitle,
      startsAt,
      ticketTypes: open.map(({ ticketTypeId, name, price, available }) => ({
        id: ticketTypeId,
        name,
        price,
        available,
      })),
    };
  }
}
