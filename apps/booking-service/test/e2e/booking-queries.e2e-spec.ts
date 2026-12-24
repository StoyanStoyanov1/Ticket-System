import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BookingOrmEntity } from '../../src/bookings/infrastructure/booking.orm-entity.js';
import { api, bearer, createTestApp } from './test-app.js';

interface Page {
  items: { id: string }[];
  nextCursor: string | null;
}

describe('Booking queries (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let userId: string;
  let token: string;
  let older: string[];
  let newer: string;
  let newest: string;

  const save = async (createdAt: string) => {
    const { id } = await database.getRepository(BookingOrmEntity).save({
      userId,
      eventId: randomUUID(),
      ticketTypeId: randomUUID(),
      quantity: 1,
      unitPrice: '10.00',
      idempotencyKey: randomUUID(),
      createdAt: new Date(createdAt),
    });
    return id;
  };

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
  });

  beforeEach(async () => {
    await database.query('TRUNCATE bookings');
    userId = randomUUID();
    token = await bearer(userId);
    older = [];
    for (let i = 0; i < 3; i++) {
      older.push(await save('2027-01-01T10:00:00.000Z'));
    }
    newer = await save('2027-01-02T10:00:00.000Z');
    newest = await save('2027-01-03T10:00:00.000Z');
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (url: string, auth = token) =>
    api(app).get(url).set('Authorization', auth);

  const page = async (url: string, auth = token) =>
    (await get(url, auth).expect(200)).body as Page;

  it('pages through every booking once, newest first', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const next: Page = await page(
        `/bookings?limit=2${cursor ? `&cursor=${cursor}` : ''}`,
      );
      seen.push(...next.items.map(({ id }) => id));
      cursor = next.nextCursor;
    } while (cursor);

    expect(seen.slice(0, 2)).toEqual([newest, newer]);
    expect(seen).toHaveLength(5);
    expect(new Set(seen)).toEqual(new Set([newest, newer, ...older]));
  });

  it('returns one booking without internal fields', async () => {
    const response = await get(`/bookings/${newest}`).expect(200);

    expect(response.body).toEqual({
      id: newest,
      eventId: expect.any(String) as string,
      ticketTypeId: expect.any(String) as string,
      quantity: 1,
      unitPrice: '10.00',
      status: 'CONFIRMED',
      createdAt: '2027-01-03T10:00:00.000Z',
    });
  });

  it('hides the bookings of another user', async () => {
    const stranger = await bearer();

    await get(`/bookings/${newest}`, stranger).expect(404);
    await get(`/bookings?userId=${userId}`, stranger).expect(403);
    expect(await page('/bookings', stranger)).toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it('lets an admin list the bookings of a user', async () => {
    const admin = await bearer(randomUUID(), 'ADMIN');

    const found = await page(`/bookings?userId=${userId}`, admin);

    expect(found.items).toHaveLength(5);
  });

  it('accepts your own id in any letter case', async () => {
    const found = await page(`/bookings?userId=${userId.toUpperCase()}`);

    expect(found.items).toHaveLength(5);
  });

  it('returns 404 for an unknown booking', async () => {
    await get(`/bookings/${randomUUID()}`).expect(404);
  });

  it.each([
    '/bookings/abc',
    '/bookings?userId=abc',
    '/bookings?cursor=abc',
    '/bookings?limit=0',
    '/bookings?limit=101',
    '/bookings?page=2',
  ])('returns 400 for %s', async (url) => {
    await get(url).expect(400);
  });

  it.each(['/bookings', `/bookings/${randomUUID()}`])(
    'returns 401 for %s without a token',
    async (url) => {
      await api(app).get(url).expect(401);
    },
  );
});
