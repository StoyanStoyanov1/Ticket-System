export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export interface NewBooking {
  userId: string;
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  unitPrice: string;
  idempotencyKey: string;
}

export interface BookingState extends NewBooking {
  status: BookingStatus;
  cancelReason: string | null;
  cancelledAt: Date | null;
}

export class InvalidBooking extends Error {}

export class Booking {
  private constructor(private readonly state: BookingState) {}

  static confirm(input: NewBooking) {
    return Booking.restore({
      ...input,
      status: BookingStatus.CONFIRMED,
      cancelReason: null,
      cancelledAt: null,
    });
  }

  static restore(state: BookingState) {
    const { quantity, unitPrice } = state;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new InvalidBooking('The quantity must be a positive integer');
    }
    if (!(Number(unitPrice) >= 0)) {
      throw new InvalidBooking('The price must not be negative');
    }
    return new Booking({ ...state });
  }

  toState(): BookingState {
    return { ...this.state };
  }
}
