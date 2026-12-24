import type { StoredBooking } from '../domain/booking.repository.js';

export function toBookingView(booking: StoredBooking) {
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
