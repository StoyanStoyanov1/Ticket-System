import type { Cursor } from '../../common/cursor.js';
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

  abstract findById(id: string): Promise<StoredBooking | null>;

  abstract findByUser(
    userId: string,
    limit: number,
    after?: Cursor,
  ): Promise<StoredBooking[]>;

  abstract cancel(id: string, userId: string, reason: string): Promise<void>;

  abstract closeEvent(eventId: string, reason: string): Promise<void>;

  abstract reserve(request: BookingRequest): Promise<StoredBooking>;
}
