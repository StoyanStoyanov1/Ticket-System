import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { api, bearer, createTestApp, receive, truncate } from './test-app.js';

interface Page {
  items: { payload: { number: number } }[];
  nextCursor: string | null;
}

describe('Notification list (e2e)', () => {
  let app: INestApplication;
  let token: string;
  const userId = randomUUID();

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncate(app);
    token = await bearer(userId);
    for (let number = 1; number <= 5; number++) {
      await receive(app, 'ticket-booked', { userId, number });
    }
    await receive(app, 'ticket-booked', { userId: randomUUID(), number: 6 });
  });

  afterAll(async () => {
    await app.close();
  });

  const list = (query = '', auth = token, id: string = userId) =>
    api(app).get(`/notifications/${id}${query}`).set('Authorization', auth);

  it('returns the notifications from newest to oldest in pages', async () => {
    const numbers: number[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `&cursor=${cursor}` : '';
      const response = await list(`?limit=2${query}`).expect(200);
      const page = response.body as Page;
      numbers.push(...page.items.map((item) => item.payload.number));
      cursor = page.nextCursor;
    } while (cursor);

    expect(numbers).toEqual([5, 4, 3, 2, 1]);
  });

  it('does not expose internal fields', async () => {
    const response = await list().expect(200);

    expect(Object.keys((response.body as Page).items[0])).toEqual([
      'id',
      'type',
      'status',
      'payload',
      'createdAt',
      'sentAt',
    ]);
  });

  it('lets an admin see the notifications of a user', async () => {
    const response = await list('', await bearer(randomUUID(), 'ADMIN')).expect(
      200,
    );

    expect((response.body as Page).items).toHaveLength(5);
  });

  it('protects the notifications of other users', async () => {
    await list('', await bearer()).expect(403);
    await api(app).get(`/notifications/${userId}`).expect(401);
  });

  it.each(['?limit=0', '?limit=101', '?cursor=abc', '?unknown=1'])(
    'returns 400 for %s',
    async (query) => {
      await list(query).expect(400);
    },
  );

  it('returns 400 for an invalid user id', async () => {
    await list('', token, 'abc').expect(400);
  });
});
