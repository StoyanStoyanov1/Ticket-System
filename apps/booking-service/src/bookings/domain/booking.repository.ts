import type { BookingState } from './booking.js';

export interface BookingRequest {
  userId: string;
  ticketTypeId: string;
  quantity: number;
  idempotencyKey: string;
}

export interface StoredBooking extends BookingState {
  id: string;
  createdAt: Date;
}

export abstract class BookingRepository {
  abstract findByKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<StoredBooking | null>;

  abstract reserve(request: BookingRequest): Promise<StoredBooking>;
}
