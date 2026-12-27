import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BookingStatus } from '../../src/bookings/domain/booking.js';
import { openEvent, statuses } from './booking-fixtures.js';
import { api, bearer, createTestApp } from './test-app.js';

describe('Cancel booking (e2e)', () => {
  let app: INestApplication;
  let event: Awaited<ReturnType<typeof openEvent>>;
  let token: string;
  let bookingId: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    event = await openEvent(app);
    token = await bearer();
    const booked = await event.book(4, token);
    bookingId = (booked.body as { id: string }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const cancel = (id = bookingId, auth = token) =>
    api(app).delete(`/bookings/${id}`).set('Authorization', auth);

  it('cancels the booking and returns the tickets', async () => {
    await cancel().expect(204);

    expect(await event.inventory()).toMatchObject({ available: 10 });
    expect(await event.bookings()).toMatchObject([
      {
        status: BookingStatus.CANCELLED,
        cancelReason: 'Cancelled by the user',
      },
    ]);
    expect(await event.cancellations()).toMatchObject([
      { payload: { bookingId, quantity: 4 } },
    ]);
  });

  it('returns the tickets only once for parallel requests', async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => cancel()),
    );

    expect(statuses(responses)).toEqual([204, ...Array<number>(9).fill(409)]);
    expect(await event.inventory()).toMatchObject({ available: 10 });
    expect(await event.cancellations()).toHaveLength(1);
  });

  it('returns 409 in the last 24 hours before the event', async () => {
    await event.change({ startsAt: new Date(Date.now() + 23 * 3_600_000) });

    await cancel().expect(409);

    expect(await event.inventory()).toMatchObject({ available: 6 });
    expect(await event.cancellations()).toHaveLength(0);
  });

  it('returns 404 for an unknown or foreign booking', async () => {
    await cancel(randomUUID()).expect(404);
    await cancel(bookingId, await bearer()).expect(404);

    expect(await event.inventory()).toMatchObject({ available: 6 });
  });

  it('returns 400 for an invalid id and 401 without a token', async () => {
    await cancel('abc').expect(400);
    await api(app).delete(`/bookings/${bookingId}`).expect(401);
  });
});
