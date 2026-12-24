import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InventoryStatus } from '../../src/inventory/domain/ticket-inventory.js';
import { openEvent } from './booking-fixtures.js';
import { api, bearer, createTestApp } from './test-app.js';

describe('Change total (e2e)', () => {
  let app: INestApplication;
  let event: Awaited<ReturnType<typeof openEvent>>;
  let organizer: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    event = await openEvent(app);
    organizer = await bearer(event.organizerId, 'ORGANIZER');
    await event.book(3);
  });

  afterAll(async () => {
    await app.close();
  });

  const patch = (
    body: object,
    { auth = organizer, type = event.ticketTypeId } = {},
  ) =>
    api(app)
      .patch(`/inventory/ticket-types/${type}`)
      .set('Authorization', auth)
      .send(body);

  it.each([
    [20, 17],
    [5, 2],
    [3, 0],
  ])('changes the total to %s', async (total, available) => {
    const response = await patch({ total }).expect(200);

    expect(response.body).toEqual({
      ticketTypeId: event.ticketTypeId,
      total,
      available,
    });
    expect(await event.inventory()).toMatchObject({ total, available });
  });

  it('allows zero when nothing is sold', async () => {
    const empty = await openEvent(app);
    const auth = await bearer(empty.organizerId, 'ORGANIZER');

    await patch({ total: 0 }, { auth, type: empty.ticketTypeId }).expect(200);

    const availability = await api(app)
      .get(`/inventory/events/${empty.eventId}`)
      .expect(200);
    expect(availability.body).toMatchObject({
      ticketTypes: [{ available: 0 }],
    });
  });

  it.each([
    ['the total is below the sold tickets', {}, 2],
    ['the sales are closed', { status: InventoryStatus.CLOSED }, 20],
    ['the event has started', { startsAt: new Date('2020-01-01') }, 20],
  ])('returns 409 when %s', async (_case, values, total) => {
    await event.change({ eventVersion: 1, ...values });

    await patch({ total }).expect(409);

    expect(await event.inventory()).toMatchObject({ total: 10, available: 7 });
  });

  it.each([{ total: -1 }, { total: 1.5 }, { total: 1_000_001 }, {}])(
    'returns 400 for %j',
    async (body) => {
      await patch(body).expect(400);
    },
  );

  it('allows only the organizer of the event', async () => {
    await api(app)
      .patch(`/inventory/ticket-types/${event.ticketTypeId}`)
      .send({ total: 20 })
      .expect(401);
    const buyer = await bearer(event.organizerId, 'USER');
    const stranger = await bearer(randomUUID(), 'ORGANIZER');
    await patch({ total: 20 }, { auth: buyer }).expect(403);
    await patch({ total: 20 }, { auth: stranger }).expect(403);
    await patch({ total: 20 }, { type: randomUUID() }).expect(404);
  });

  it('never sells more than the new total during purchases', async () => {
    await Promise.all([
      patch({ total: 6 }),
      ...Array.from({ length: 10 }, () => event.book(1)),
    ]);

    const { total, available } = (await event.inventory())!;
    const sold = (await event.bookings()).reduce(
      (sum, booking) => sum + booking.quantity,
      0,
    );
    expect(available).toBeGreaterThanOrEqual(0);
    expect(total - available).toBe(sold);
  });
});
