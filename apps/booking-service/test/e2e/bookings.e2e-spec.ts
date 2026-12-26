import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OutboxMessage } from '@app/messaging';
import { BookingOrmEntity } from '../../src/bookings/infrastructure/booking.orm-entity.js';
import { SyncInventory } from '../../src/inventory/application/sync-inventory.js';
import { InventoryStatus } from '../../src/inventory/domain/ticket-inventory.js';
import { TicketInventoryOrmEntity } from '../../src/inventory/infrastructure/ticket-inventory.orm-entity.js';
import { api, bearer, createTestApp } from './test-app.js';

describe('Bookings (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let userId: string;
  let token: string;
  let eventId: string;
  let ticketTypeId: string;

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
  });

  beforeEach(async () => {
    await database.query(
      'TRUNCATE ticket_inventory, bookings, outbox_messages',
    );
    userId = randomUUID();
    token = await bearer(userId);
    eventId = randomUUID();
    ticketTypeId = randomUUID();
    await app.get(SyncInventory).execute({
      eventId,
      organizerId: randomUUID(),
      title: 'Concert',
      startsAt: '2030-07-10T20:00:00.000Z',
      version: 1,
      ticketTypes: [
        { id: ticketTypeId, name: 'VIP', price: '80.00', quantity: 10 },
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const book = (
    quantity: number,
    { key = randomUUID() as string, auth = token, type = ticketTypeId } = {},
  ) =>
    api(app)
      .post('/bookings')
      .set('Authorization', auth)
      .set('Idempotency-Key', key)
      .send({ ticketTypeId: type, quantity });

  const change = (values: Partial<TicketInventoryOrmEntity>) =>
    database
      .getRepository(TicketInventoryOrmEntity)
      .update({ ticketTypeId }, values);

  const stored = async () => {
    const inventory = await database
      .getRepository(TicketInventoryOrmEntity)
      .findOneByOrFail({ ticketTypeId });
    return {
      available: inventory.available,
      bookings: await database.getRepository(BookingOrmEntity).count(),
      messages: await database.getRepository(OutboxMessage).count(),
    };
  };

  const statuses = (responses: { status: number }[]) =>
    responses.map(({ status }) => status).sort((a, b) => a - b);

  it('books tickets and records the message', async () => {
    const response = await book(2).expect(201);

    expect(response.body).toEqual({
      id: expect.any(String) as string,
      eventId,
      ticketTypeId,
      quantity: 2,
      unitPrice: '80.00',
      status: 'CONFIRMED',
      createdAt: expect.any(String) as string,
    });
    expect(await stored()).toEqual({ available: 8, bookings: 1, messages: 1 });
    const message = await database
      .getRepository(OutboxMessage)
      .findOneByOrFail({ topic: 'ticket-booked' });
    expect(message.payload).toMatchObject({
      userId,
      eventTitle: 'Concert',
      ticketName: 'VIP',
      quantity: 2,
      unitPrice: '80.00',
    });
  });

  it('never sells more tickets than there are', async () => {
    const buyers = await Promise.all(
      Array.from({ length: 30 }, () => bearer()),
    );

    const responses = await Promise.all(
      buyers.map((auth) => book(1, { auth })),
    );

    expect(statuses(responses)).toEqual([
      ...Array<number>(10).fill(201),
      ...Array<number>(20).fill(409),
    ]);
    expect(await stored()).toEqual({
      available: 0,
      bookings: 10,
      messages: 10,
    });
  });

  it('makes one booking for a key sent many times at once', async () => {
    const key = randomUUID();

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => book(10, { key })),
    );

    expect(statuses(responses)).toEqual([...Array<number>(9).fill(200), 201]);
    expect(
      new Set(responses.map((response) => (response.body as { id: string }).id))
        .size,
    ).toBe(1);
    expect(await stored()).toEqual({ available: 0, bookings: 1, messages: 1 });
  });

  it('rejects a key used with different data', async () => {
    const key = randomUUID();
    await book(2, { key }).expect(201);

    await book(3, { key }).expect(422);
    await book(2, { key, type: randomUUID() }).expect(422);

    expect(await stored()).toEqual({ available: 8, bookings: 1, messages: 1 });
  });

  it('keeps the keys of different users apart', async () => {
    const key = randomUUID();
    await book(1, { key }).expect(201);

    await book(1, { key, auth: await bearer() }).expect(201);

    expect(await stored()).toEqual({ available: 8, bookings: 2, messages: 2 });
  });

  it.each([
    ['there are not enough tickets', { available: 1 }, 2],
    ['the sales are closed', { status: InventoryStatus.CLOSED }, 1],
    ['the event has started', { startsAt: new Date('2020-01-01') }, 1],
  ])('returns 409 when %s', async (_case, values, quantity) => {
    await change({ eventVersion: 1, ...values });

    await book(quantity).expect(409);

    expect(await stored()).toEqual({
      available: 'available' in values ? values.available : 10,
      bookings: 0,
      messages: 0,
    });
  });

  it('returns 404 for an unknown ticket type', async () => {
    await book(1, { type: randomUUID() }).expect(404);
  });

  it.each([0, -1, 1.5, 11])('returns 400 for quantity %s', async (quantity) => {
    await book(quantity).expect(400);
  });

  it('returns 400 without a valid Idempotency-Key', async () => {
    await api(app)
      .post('/bookings')
      .set('Authorization', token)
      .send({ ticketTypeId, quantity: 1 })
      .expect(400);
    await book(1, { key: 'abc' }).expect(400);
  });

  it('returns 401 without a token', async () => {
    await api(app)
      .post('/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({ ticketTypeId, quantity: 1 })
      .expect(401);
  });
});
