import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  EventPublisher,
  OutboxMessage,
  OutboxRelayService,
  type OutgoingMessage,
} from '@app/messaging';
import { api, bearer, createTestApp } from './test-app.js';

interface Created {
  id: string;
  ticketTypes: { id: string; name: string; price: string }[];
}

describe('Outbox (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let relay: OutboxRelayService;
  let publisher: EventPublisher;
  let admin: string;
  let organizer: string;
  let categoryId: string;
  let cityId: string;

  const post = async <T = { id: string }>(
    url: string,
    body: object,
    token = admin,
  ) => {
    const response = await api(app)
      .post(url)
      .set('Authorization', token)
      .send(body)
      .expect(201);
    return response.body as T;
  };

  const details = (title: string) => ({
    title,
    description: 'Description',
    startsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    categoryId,
    address: { cityId, street: 'Street 1', venueName: 'Hall' },
  });

  const create = () =>
    post<Created>(
      '/events',
      {
        ...details('Concert'),
        ticketTypes: [{ name: 'VIP', price: 80, quantity: 100 }],
      },
      organizer,
    );

  const review = (path: string, action = 'approve', body: object = {}) =>
    api(app)
      .post(`/admin/${path}/${action}`)
      .set('Authorization', admin)
      .send(body);

  const change = async (event: Created, version: number) => {
    const response = await api(app)
      .put(`/events/${event.id}`)
      .set('Authorization', organizer)
      .send({
        ...details('Changed'),
        version,
        ticketTypes: [{ id: event.ticketTypes[0].id, name: 'VIP', price: 90 }],
      })
      .expect(202);
    return response.body.id as string;
  };

  const rows = () =>
    database
      .getRepository(OutboxMessage)
      .find({ order: { createdAt: 'ASC', id: 'ASC' } });

  const waiting = async () =>
    (await rows()).filter((row) => !row.publishedAt).length;

  const addRows = (count: number) =>
    database.query(
      `INSERT INTO outbox_messages (topic, message_key, payload) SELECT 'event-created', number::text, '{}' FROM generate_series(1, $1::int) AS number`,
      [count],
    );

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
    relay = app.get(OutboxRelayService, { strict: false });
    publisher = app.get(EventPublisher, { strict: false });
    admin = await bearer('ADMIN');
    organizer = await bearer('ORGANIZER');
    const countryId = (await post('/admin/countries', { name: 'Greece' })).id;
    cityId = (await post('/cities', { countryId, name: 'Athens' })).id;
    categoryId = (
      await post('/admin/categories', { name: 'Music', slug: 'music' })
    ).id;
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await database.query('TRUNCATE outbox_messages');
  });

  afterAll(async () => {
    await app.close();
  });

  it('writes event-created once when two admins approve together', async () => {
    const event = await create();

    const responses = await Promise.all([
      review(`events/${event.id}`),
      review(`events/${event.id}`),
    ]);

    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    const written = await rows();
    const find = (topic: string) => written.find((row) => row.topic === topic);
    expect(written).toHaveLength(2);
    expect(find('event-reviewed')).toMatchObject({
      messageKey: event.id,
      payload: { decision: 'APPROVED', reason: null },
    });
    expect(find('event-created')).toMatchObject({
      messageKey: event.id,
      publishedAt: null,
      payload: {
        eventId: event.id,
        version: 2,
        ticketTypes: [{ price: '80.00', quantity: 100 }],
      },
    });
  });

  it('sends a subcategory together with its parents', async () => {
    const parent = (
      await post('/admin/categories', { name: 'Sport', slug: 'sport' })
    ).id;
    const child = (
      await post('/admin/categories', {
        name: 'Tennis',
        slug: 'tennis',
        parentId: parent,
      })
    ).id;
    const original = categoryId;
    categoryId = child;
    const event = await create();
    categoryId = original;

    await review(`events/${event.id}`).expect(200);

    const created = (await rows()).find((row) => row.topic === 'event-created');
    const { categoryIds } = created!.payload as { categoryIds: string[] };
    expect(categoryIds.sort()).toEqual([parent, child].sort());
  });

  it('writes only the decision for a rejected event', async () => {
    const event = await create();

    await review(`events/${event.id}`, 'reject', { reason: 'No' }).expect(200);

    expect(await rows()).toEqual([
      expect.objectContaining({
        topic: 'event-reviewed',
        payload: expect.objectContaining({
          decision: 'REJECTED',
          reason: 'No',
        }),
      }),
    ]);
  });

  it('writes nothing for a waiting change', async () => {
    const event = await create();
    await review(`events/${event.id}`).expect(200);
    await database.query('TRUNCATE outbox_messages');

    await change(event, 2);

    expect(await rows()).toEqual([]);
  });

  it('writes event-updated when a change is approved', async () => {
    const event = await create();
    await review(`events/${event.id}`).expect(200);
    const requestId = await change(event, 2);
    await database.query('TRUNCATE outbox_messages');

    await review(`change-requests/${requestId}`).expect(200);

    expect(await rows()).toEqual([
      expect.objectContaining({
        topic: 'event-updated',
        messageKey: event.id,
        payload: expect.objectContaining({ title: 'Changed', version: 3 }),
      }),
    ]);
  });

  it('keeps the event pending when the message cannot be stored', async () => {
    const event = await create();
    await database.query('ALTER TABLE outbox_messages RENAME TO outbox_hidden');

    try {
      await review(`events/${event.id}`).expect(500);
    } finally {
      await database.query(
        'ALTER TABLE outbox_hidden RENAME TO outbox_messages',
      );
    }

    const found = await database.query(
      'SELECT review_status, version FROM events WHERE id = $1',
      [event.id],
    );
    expect(found).toEqual([{ review_status: 'PENDING', version: 1 }]);
  });

  it('keeps the rows waiting until publishing works again', async () => {
    await addRows(3);
    const publish = vi
      .spyOn(publisher, 'publish')
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue();

    await expect(relay.publishPending()).rejects.toThrow('down');
    expect(await waiting()).toBe(3);

    await expect(relay.publishPending()).resolves.toBe(3);
    expect(await waiting()).toBe(0);
    expect(publish).toHaveBeenCalledTimes(2);
  });

  it('does not send a row twice when two relays run together', async () => {
    await addRows(150);
    const sent: OutgoingMessage[] = [];
    vi.spyOn(publisher, 'publish').mockImplementation(async (messages) => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      sent.push(...messages);
    });

    await Promise.all([relay.publishPending(), relay.publishPending()]);

    expect(sent).toHaveLength(150);
    expect(
      new Set(sent.map((message) => message.envelope.messageId)).size,
    ).toBe(150);
    expect(await waiting()).toBe(0);
  });

  it('removes only rows published more than 7 days ago', async () => {
    await addRows(3);
    await database.query(
      `UPDATE outbox_messages SET published_at = now() - interval '8 days' WHERE message_key = '1'`,
    );
    await database.query(
      `UPDATE outbox_messages SET published_at = now() WHERE message_key = '2'`,
    );

    await relay.removeOld();

    expect(
      (await rows())
        .map((row) => row.messageKey)
        .sort((a, b) => a.localeCompare(b)),
    ).toEqual(['2', '3']);
  });
});
