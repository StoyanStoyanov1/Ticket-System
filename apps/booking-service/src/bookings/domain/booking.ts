import { BookingAlreadyCancelled, TooLateToCancel } from './booking.errors.js';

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

const CANCELLATION_NOTICE_MS = 24 * 60 * 60 * 1000;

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

  cancel(reason: string, startsAt: Date, now: Date) {
    if (this.state.status === BookingStatus.CANCELLED) {
      throw new BookingAlreadyCancelled();
    }
    if (startsAt.getTime() - now.getTime() < CANCELLATION_NOTICE_MS) {
      throw new TooLateToCancel();
    }
    return this.revoke(reason, now);
  }

  revoke(reason: string, now: Date) {
    if (this.state.status === BookingStatus.CANCELLED) {
      throw new BookingAlreadyCancelled();
    }
    return Booking.restore({
      ...this.state,
      status: BookingStatus.CANCELLED,
      cancelReason: reason,
      cancelledAt: now,
    });
  }

  toState(): BookingState {
    return { ...this.state };
  }
}
