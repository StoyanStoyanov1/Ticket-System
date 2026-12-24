import { Injectable } from '@nestjs/common';
import { IdempotencyKeyReused } from '../domain/booking.errors.js';
import {
  BookingRepository,
  type BookingRequest,
  type StoredBooking,
} from '../domain/booking.repository.js';

@Injectable()
export class BookTickets {
  constructor(private readonly bookings: BookingRepository) {}

  async execute(request: BookingRequest) {
    const earlier = await this.findEarlier(request);
    if (earlier) {
      return this.repeated(request, earlier);
    }
    try {
      const booking = await this.bookings.reserve(request);
      return { booking: this.view(booking), created: true };
    } catch (error) {
      const winner = await this.findEarlier(request);
      if (winner) {
        return this.repeated(request, winner);
      }
      throw error;
    }
  }

  private findEarlier({ userId, idempotencyKey }: BookingRequest) {
    return this.bookings.findByKey(userId, idempotencyKey);
  }

  private repeated(request: BookingRequest, booking: StoredBooking) {
    const sameTickets =
      booking.ticketTypeId === request.ticketTypeId.toLowerCase() &&
      booking.quantity === request.quantity;
    if (!sameTickets) {
      throw new IdempotencyKeyReused();
    }
    return { booking: this.view(booking), created: false };
  }

  private view(booking: StoredBooking) {
    const { id, eventId, ticketTypeId, quantity, unitPrice } = booking;
    return {
      id,
      eventId,
      ticketTypeId,
      quantity,
      unitPrice,
      status: booking.status,
      createdAt: booking.createdAt,
    };
  }
}
