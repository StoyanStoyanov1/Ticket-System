import { Injectable } from '@nestjs/common';
import type { EventDeletedData } from '@app/contracts';
import { BookingRepository } from '../domain/booking.repository.js';

@Injectable()
export class CloseEvent {
  constructor(private readonly bookings: BookingRepository) {}

  execute({ eventId, reason }: EventDeletedData) {
    return this.bookings.closeEvent(eventId, reason);
  }
}
