import { Injectable } from '@nestjs/common';
import { BookingRepository } from '../domain/booking.repository.js';

export const CANCELLED_BY_USER = 'Cancelled by the user';

@Injectable()
export class CancelBooking {
  constructor(private readonly bookings: BookingRepository) {}

  execute(id: string, userId: string) {
    return this.bookings.cancel(id, userId, CANCELLED_BY_USER);
  }
}
