import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, bearer, createTestApp } from './test-app.js';

interface TicketType {
  id: string;
  name: string;
  price: string;
}

describe('Events (e2e)', () => {
  let app: INestApplication;
  let admin: string;
  let organizer: string;
  let categoryId: string;
  let parentCategoryId: string;
  let cityId: string;
  const missingId = '00000000-0000-4000-8000-000000000000';
  const startsAt = new Date(Date.now() + 30 * 86_400_000).toISOString();

  beforeAll(async () => {
    app = await createTestApp();
    admin = await bearer('ADMIN');
    organizer = await bearer('ORGANIZER');
    const post = async (url: string, body: object) => {
      const response = await api(app)
        .post(url)
        .set('Authorization', admin)
        .send(body)
        .expect(201);
      return response.body.id as string;
    };
    const countryId = await post('/admin/countries', { name: 'Greece' });
    cityId = await post('/cities', { countryId, name: 'Athens' });
    parentCategoryId = await post('/admin/categories', {
      name: 'Theatre',
      slug: 'theatre',
    });
    categoryId = await post('/admin/categories', {
      name: 'Drama',
      slug: 'drama',
      parentId: parentCategoryId,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const details = (overrides: object = {}) => ({
    title: 'Concert',
    description: 'Open air',
    startsAt,
    categoryId,
    address: { cityId, street: 'Street 1', venueName: 'Hall' },
    ...overrides,
  });

  const newEvent = (overrides: object = {}) =>
    details({
      ticketTypes: [
        { name: 'VIP', price: 80, quantity: 100 },
        { name: 'Normal', price: 30, quantity: 900 },
      ],
      ...overrides,
    });

  const create = (body: object, token = organizer) =>
    api(app).post('/events').set('Authorization', token).send(body);

  const edit = (id: string, body: object, token = organizer) =>
    api(app).put(`/events/${id}`).set('Authorization', token).send(body);

  const review = (path: string, action: string, body: object = {}) =>
    api(app)
      .post(`/admin/${path}/${action}`)
      .set('Authorization', admin)
      .send(body);

  const list = async (path: string, query: object) => {
    const response = await api(app)
      .get(`/admin/${path}`)
      .query(query)
      .set('Authorization', admin)
      .expect(200);
    return response.body;
  };

  const keep = (ticketTypes: TicketType[]) =>
    ticketTypes.map(({ id, name, price }) => ({
      id,
      name,
      price: Number(price),
    }));

  const approvedEvent = async () => {
    const created = await create(newEvent()).expect(201);
    const approved = await review(
      `events/${created.body.id}`,
      'approve',
    ).expect(200);
    return approved.body as {
      id: string;
      version: number;
      ticketTypes: TicketType[];
    };
  };

  it('creates a pending event with its ticket types', async () => {
    const response = await create(newEvent()).expect(201);

    expect(response.body).toMatchObject({
      reviewStatus: 'PENDING',
      version: 1,
      address: { cityId },
    });
    expect(response.body.ticketTypes).toHaveLength(2);
    expect(response.body.ticketTypes).toContainEqual(
      expect.objectContaining({ name: 'VIP', price: '80.00' }),
    );
  });

  it('lets only organizers create events', async () => {
    await api(app).post('/events').send(newEvent()).expect(401);
    await create(newEvent(), await bearer('USER')).expect(403);
    await create(newEvent(), admin).expect(403);
  });

  it('rejects invalid events without saving anything', async () => {
    const database = app.get<DataSource>(getDataSourceToken());
    const count = () =>
      database.query('SELECT count(*) FROM addresses') as Promise<unknown>;
    const before = await count();

    await create(newEvent({ startsAt: '2020-01-01T10:00:00Z' })).expect(400);
    await create(newEvent({ ticketTypes: [] })).expect(400);
    await create(newEvent({ categoryId: parentCategoryId })).expect(400);
    await create(newEvent({ categoryId: missingId })).expect(404);
    await create(
      newEvent({
        ticketTypes: [
          { name: 'VIP', price: 1, quantity: 1 },
          { name: 'vip', price: 2, quantity: 1 },
        ],
      }),
    ).expect(400);

    expect(await count()).toEqual(before);
  });

  it('reviews a pending event only once', async () => {
    const created = await create(newEvent()).expect(201);
    const path = `events/${created.body.id}`;

    await review(path, 'reject').expect(400);
    const rejected = await review(path, 'reject', { reason: 'No' }).expect(200);
    await review(path, 'approve').expect(409);
    await review(`events/${missingId}`, 'approve').expect(404);

    expect(rejected.body).toMatchObject({
      reviewStatus: 'REJECTED',
      rejectReason: 'No',
      version: 2,
    });
  });

  it('pages through the pending events without repeats', async () => {
    await create(newEvent()).expect(201);
    await create(newEvent()).expect(201);
    await create(newEvent()).expect(201);
    const all = await list('events', { limit: 100 });
    const paged: string[] = [];
    let cursor: string | null = null;

    do {
      const page: { items: { id: string }[]; nextCursor: string | null } =
        await list('events', { limit: 2, ...(cursor && { cursor }) });
      paged.push(...page.items.map((item) => item.id));
      cursor = page.nextCursor;
    } while (cursor);

    expect(paged).toEqual(all.items.map((item: { id: string }) => item.id));
    await api(app)
      .get('/admin/events?cursor=abc')
      .set('Authorization', admin)
      .expect(400);
  });

  it('changes an unapproved event at once', async () => {
    const created = await create(newEvent()).expect(201);
    const [first, second] = created.body.ticketTypes as TicketType[];
    const body = details({
      title: 'Edited',
      version: 1,
      ticketTypes: [
        { id: first.id, name: second.name, price: 10 },
        { name: 'Kids', price: 5, quantity: 50 },
      ],
    });

    await edit(created.body.id, body, await bearer('ORGANIZER')).expect(403);
    const updated = await edit(created.body.id, body).expect(200);
    await edit(created.body.id, body).expect(409);

    expect(updated.body).toMatchObject({ title: 'Edited', version: 2 });
    expect(
      updated.body.ticketTypes.map((type: TicketType) => type.name).sort(),
    ).toEqual(['Kids', second.name].sort());
  });

  it('keeps an approved event until the change is approved', async () => {
    const event = await approvedEvent();
    const body = details({
      title: 'Later',
      version: event.version,
      ticketTypes: keep(event.ticketTypes),
    });

    await edit(event.id, {
      ...body,
      ticketTypes: [keep(event.ticketTypes)[0]],
    }).expect(400);
    const change = await edit(event.id, body).expect(202);
    await edit(event.id, body).expect(409);
    const pending = await list('change-requests', { limit: 100 });

    expect(pending.items).toContainEqual(
      expect.objectContaining({
        id: change.body.id,
        event: expect.objectContaining({ title: 'Concert' }),
        changes: expect.objectContaining({ title: 'Later' }),
      }),
    );

    const applied = await review(
      `change-requests/${change.body.id}`,
      'approve',
    ).expect(200);
    await review(`change-requests/${change.body.id}`, 'approve').expect(409);

    expect(applied.body).toMatchObject({
      title: 'Later',
      reviewStatus: 'APPROVED',
      version: event.version + 1,
    });
  });

  it('leaves the event unchanged when the change is rejected', async () => {
    const event = await approvedEvent();
    const change = await edit(
      event.id,
      details({
        title: 'Never',
        version: event.version,
        ticketTypes: keep(event.ticketTypes),
      }),
    ).expect(202);
    const path = `change-requests/${change.body.id}`;

    await review(path, 'reject').expect(400);
    await review(path, 'reject', { reason: 'No' }).expect(200);
    await review(path, 'approve').expect(409);
    const database = app.get<DataSource>(getDataSourceToken());
    const rows = await database.query(
      'SELECT title, version FROM events WHERE id = $1',
      [event.id],
    );

    expect(rows).toEqual([{ title: 'Concert', version: event.version }]);
  });

  it('keeps the request pending when the change cannot be applied', async () => {
    const event = await approvedEvent();
    const change = await edit(
      event.id,
      details({
        version: event.version,
        ticketTypes: keep(event.ticketTypes),
      }),
    ).expect(202);
    const database = app.get<DataSource>(getDataSourceToken());
    await database.query(
      `UPDATE event_change_requests SET changes = jsonb_set(changes, '{startsAt}', '"2020-01-01T00:00:00Z"') WHERE id = $1`,
      [change.body.id],
    );

    await review(`change-requests/${change.body.id}`, 'approve').expect(400);
    const rows = await database.query(
      'SELECT status FROM event_change_requests WHERE id = $1',
      [change.body.id],
    );

    expect(rows).toEqual([{ status: 'PENDING' }]);
  });
});
