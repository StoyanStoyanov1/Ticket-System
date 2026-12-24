import { Injectable } from '@nestjs/common';
import {
  BookingRepository,
  type BookingRequest,
} from '../domain/booking.repository.js';

@Injectable()
export class BookTickets {
  constructor(private readonly bookings: BookingRepository) {}

  async execute(request: BookingRequest) {
    const booking = await this.bookings.reserve(request);
    const { id, eventId, ticketTypeId, quantity, unitPrice, status } = booking;
    return {
      id,
      eventId,
      ticketTypeId,
      quantity,
      unitPrice,
      status,
      createdAt: booking.createdAt,
    };
  }
}
