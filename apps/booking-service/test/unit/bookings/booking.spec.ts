import { describe, expect, it } from 'vitest';
import {
  Booking,
  BookingStatus,
  InvalidBooking,
} from '../../../src/bookings/domain/booking.js';
import {
  BookingAlreadyCancelled,
  TooLateToCancel,
} from '../../../src/bookings/domain/booking.errors.js';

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

  const startsAt = new Date('2027-07-10T20:00:00Z');
  const hoursBefore = (hours: number) =>
    new Date(startsAt.getTime() - hours * 3_600_000);

  it('can be cancelled up to 24 hours before the event', () => {
    const now = hoursBefore(24);

    const cancelled = Booking.confirm(input).cancel('Plans', startsAt, now);

    expect(cancelled.toState()).toMatchObject({
      status: BookingStatus.CANCELLED,
      cancelReason: 'Plans',
      cancelledAt: now,
    });
  });

  it('cannot be cancelled by the buyer in the last 24 hours', () => {
    expect(() =>
      Booking.confirm(input).cancel('Plans', startsAt, hoursBefore(23)),
    ).toThrow(TooLateToCancel);
  });

  it('can be revoked at any time', () => {
    const revoked = Booking.confirm(input).revoke('Rain', hoursBefore(1));

    expect(revoked.toState()).toMatchObject({
      status: BookingStatus.CANCELLED,
      cancelReason: 'Rain',
    });
  });

  it('cannot be cancelled twice', () => {
    const revoked = Booking.confirm(input).revoke('Rain', hoursBefore(48));

    expect(() => revoked.revoke('Rain', hoursBefore(48))).toThrow(
      BookingAlreadyCancelled,
    );
    expect(() => revoked.cancel('Plans', startsAt, hoursBefore(48))).toThrow(
      BookingAlreadyCancelled,
    );
  });
});
