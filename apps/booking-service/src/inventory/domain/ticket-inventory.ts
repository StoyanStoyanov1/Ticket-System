export enum InventoryStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export interface TicketInventoryState {
  ticketTypeId: string;
  eventId: string;
  organizerId: string;
  eventTitle: string;
  name: string;
  price: string;
  total: number;
  available: number;
  startsAt: Date;
  status: InventoryStatus;
  eventVersion: number;
}

export type NewTicketInventory = Omit<
  TicketInventoryState,
  'available' | 'status'
>;

export class InvalidTicketInventory extends Error {}

export class TicketInventory {
  private constructor(private readonly state: TicketInventoryState) {}

  static open(input: NewTicketInventory) {
    return TicketInventory.restore({
      ...input,
      available: input.total,
      status: InventoryStatus.OPEN,
    });
  }

  static restore(state: TicketInventoryState) {
    const { total, available, price } = state;
    if (!Number.isInteger(total) || total < 0) {
      throw new InvalidTicketInventory(
        'The total must be a non-negative integer',
      );
    }
    if (!Number.isInteger(available) || available < 0 || available > total) {
      throw new InvalidTicketInventory(
        'The available tickets must be between 0 and the total',
      );
    }
    if (!(Number(price) >= 0)) {
      throw new InvalidTicketInventory('The price must not be negative');
    }
    return new TicketInventory({ ...state });
  }

  toState(): TicketInventoryState {
    return { ...this.state };
  }
}
