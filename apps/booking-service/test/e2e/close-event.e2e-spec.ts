import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CloseEvent } from '../../src/bookings/application/close-event.js';
import { BookingStatus } from '../../src/bookings/domain/booking.js';
import { SyncInventory } from '../../src/inventory/application/sync-inventory.js';
import { InventoryStatus } from '../../src/inventory/domain/ticket-inventory.js';
import { openEvent } from './booking-fixtures.js';
import { api, bearer, createTestApp } from './test-app.js';

describe('Close event (e2e)', () => {
  let app: INestApplication;
  let event: Awaited<ReturnType<typeof openEvent>>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    event = await openEvent(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const close = () => {
    const { eventId, organizerId, title, startsAt } = event.snapshot;
    return app.get(CloseEvent).execute({
      eventId,
      organizerId,
      title,
      startsAt,
      reason: 'Rain',
      removedBy: 'ADMIN',
    });
  };

  it('closes the sales and cancels the confirmed bookings', async () => {
    const token = await bearer();
    const first = await event.book(2, token);
    await event.book(3);
    await event.book(1);
    await api(app)
      .delete(`/bookings/${(first.body as { id: string }).id}`)
      .set('Authorization', token)
      .expect(204);
    await event.change({ startsAt: new Date(Date.now() + 3_600_000) });

    await close();

    expect(await event.inventory()).toMatchObject({
      status: InventoryStatus.CLOSED,
      available: 10,
    });
    const bookings = await event.bookings();
    expect(bookings.map((booking) => booking.status)).toEqual(
      Array(3).fill(BookingStatus.CANCELLED),
    );
    expect(
      bookings
        .map((booking) => booking.cancelReason!)
        .sort((a, b) => a.localeCompare(b)),
    ).toEqual(['Cancelled by the user', 'Rain', 'Rain']);
    expect(await event.cancellations()).toHaveLength(3);
    await event.book(1).then(({ status }) => expect(status).toBe(409));
  });

  it('does nothing when the message arrives again', async () => {
    await event.book(2);

    await close();
    await close();

    expect(await event.inventory()).toMatchObject({ available: 10 });
    expect(await event.cancellations()).toHaveLength(1);
  });

  it('does not open sales for an event that is already removed', async () => {
    await event.database.query('TRUNCATE ticket_inventory');

    await close();
    await app.get(SyncInventory).execute(event.snapshot);

    expect(await event.inventory()).toBeNull();
  });

  it('cancels every booking made while the event is closing', async () => {
    const [, ...responses] = await Promise.all([
      close(),
      ...Array.from({ length: 10 }, () => event.book(1)),
    ]);

    const made = responses.filter(
      (response) => (response as { status: number }).status === 201,
    );
    const bookings = await event.bookings();
    expect(bookings).toHaveLength(made.length);
    expect(
      bookings.filter((booking) => booking.status === BookingStatus.CONFIRMED),
    ).toHaveLength(0);
    expect(await event.inventory()).toMatchObject({ available: 10 });
  });
});
