import { describe, expect, it } from 'vitest';
import {
  Booking,
  BookingStatus,
  InvalidBooking,
} from '../../../src/bookings/domain/booking.js';

describe('Booking', () => {
  const input = {
    userId: 'user-1',
    eventId: 'event-1',
    ticketTypeId: 'type-1',
    quantity: 2,
    unitPrice: '80.00',
    idempotencyKey: 'key-1',
  };

  it('starts as confirmed', () => {
    expect(Booking.confirm(input).toState()).toEqual({
      ...input,
      status: BookingStatus.CONFIRMED,
      cancelReason: null,
      cancelledAt: null,
    });
  });

  it.each([
    ['a zero quantity', { quantity: 0 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a negative price', { unitPrice: '-1.00' }],
  ])('rejects %s', (_case, change) => {
    expect(() => Booking.confirm({ ...input, ...change })).toThrow(
      InvalidBooking,
    );
  });
});
