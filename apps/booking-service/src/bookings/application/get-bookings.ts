import { Injectable } from '@nestjs/common';
import { encodeCursor, type Cursor } from '../../common/cursor.js';
import { BookingRepository } from '../domain/booking.repository.js';
import { toBookingView } from './booking.view.js';

@Injectable()
export class GetBookings {
  constructor(private readonly bookings: BookingRepository) {}

  async one(id: string, userId: string) {
    const booking = await this.bookings.findById(id);
    return booking?.userId === userId ? toBookingView(booking) : null;
  }

  async list(userId: string, limit: number, after?: Cursor) {
    const found = await this.bookings.findByUser(userId, limit + 1, after);
    const items = found.slice(0, limit);
    const last = items.at(-1);
    return {
      items: items.map(toBookingView),
      nextCursor: found.length > limit && last ? encodeCursor(last) : null,
    };
  }
}
