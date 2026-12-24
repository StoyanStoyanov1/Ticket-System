import { describe, expect, it, vi } from 'vitest';
import { GetBookings } from '../../../src/bookings/application/get-bookings.js';
import type { BookingRepository } from '../../../src/bookings/domain/booking.repository.js';
import { decodeCursor } from '../../../src/common/cursor.js';

describe('GetBookings', () => {
  const booking = (n: number) => ({
    id: `00000000-0000-4000-8000-00000000000${n}`,
    userId: 'user-1',
    eventId: 'event-1',
    ticketTypeId: 'type-1',
    quantity: 1,
    unitPrice: '10.00',
    idempotencyKey: 'key-1',
    status: 'CONFIRMED',
    createdAt: new Date(`2027-01-0${n}T10:00:00Z`),
  });
  const repository = {
    findById: vi.fn(),
    findByUser: vi.fn(),
  };
  const service = new GetBookings(repository as unknown as BookingRepository);

  it('returns a booking only to its owner', async () => {
    repository.findById.mockResolvedValue(booking(1));

    expect(await service.one('booking-1', 'user-1')).toMatchObject({
      id: booking(1).id,
    });
    expect(await service.one('booking-1', 'user-2')).toBeNull();
  });

  it('points to the next page when there is more', async () => {
    repository.findByUser.mockResolvedValue([
      booking(3),
      booking(2),
      booking(1),
    ]);

    const { items, nextCursor } = await service.list('user-1', 2);

    expect(repository.findByUser).toHaveBeenCalledWith('user-1', 3, undefined);
    expect(items.map(({ id }) => id)).toEqual([booking(3).id, booking(2).id]);
    expect(decodeCursor(nextCursor!)).toEqual({
      id: booking(2).id,
      createdAt: booking(2).createdAt,
    });
  });

  it('has no cursor on the last page', async () => {
    repository.findByUser.mockResolvedValue([booking(1)]);

    expect((await service.list('user-1', 2)).nextCursor).toBeNull();
  });
});
