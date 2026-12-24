import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookTickets } from '../../../src/bookings/application/book-tickets.js';
import {
  IdempotencyKeyReused,
  TicketsUnavailable,
} from '../../../src/bookings/domain/booking.errors.js';
import type { BookingRepository } from '../../../src/bookings/domain/booking.repository.js';

describe('BookTickets', () => {
  const request = {
    userId: 'user-1',
    ticketTypeId: 'TYPE-1',
    quantity: 2,
    idempotencyKey: 'key-1',
  };
  const booking = {
    id: 'booking-1',
    userId: 'user-1',
    eventId: 'event-1',
    ticketTypeId: 'type-1',
    quantity: 2,
    unitPrice: '80.00',
    status: 'CONFIRMED',
    createdAt: new Date('2027-01-01T10:00:00Z'),
  };
  const view = {
    id: 'booking-1',
    eventId: 'event-1',
    ticketTypeId: 'type-1',
    quantity: 2,
    unitPrice: '80.00',
    status: 'CONFIRMED',
    createdAt: booking.createdAt,
  };
  const repository = { findByKey: vi.fn(), reserve: vi.fn() };
  const service = new BookTickets(repository as unknown as BookingRepository);

  beforeEach(() => {
    vi.resetAllMocks();
    repository.findByKey.mockResolvedValue(null);
    repository.reserve.mockResolvedValue(booking);
  });

  it('reserves tickets for a new key', async () => {
    expect(await service.execute(request)).toEqual({
      booking: view,
      created: true,
    });
    expect(repository.reserve).toHaveBeenCalledWith(request);
  });

  it('returns the earlier booking for a repeated key', async () => {
    repository.findByKey.mockResolvedValue(booking);

    expect(await service.execute(request)).toEqual({
      booking: view,
      created: false,
    });
    expect(repository.reserve).not.toHaveBeenCalled();
  });

  it('rejects a repeated key with different data', async () => {
    repository.findByKey.mockResolvedValue(booking);

    await expect(service.execute({ ...request, quantity: 3 })).rejects.toThrow(
      IdempotencyKeyReused,
    );
  });

  it('returns the booking of a parallel request that won', async () => {
    repository.findByKey.mockResolvedValueOnce(null).mockResolvedValue(booking);
    repository.reserve.mockRejectedValue(new TicketsUnavailable());

    expect(await service.execute(request)).toEqual({
      booking: view,
      created: false,
    });
  });

  it('passes on a failure when there is no earlier booking', async () => {
    repository.reserve.mockRejectedValue(new TicketsUnavailable());

    await expect(service.execute(request)).rejects.toThrow(TicketsUnavailable);
  });
});
