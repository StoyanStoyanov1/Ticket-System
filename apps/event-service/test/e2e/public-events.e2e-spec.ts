import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, bearer, createTestApp } from './test-app.js';

interface Created {
  id: string;
  version: number;
  ticketTypes: { id: string; name: string; price: string }[];
}

describe('Public events (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let admin: string;
  let organizer: string;
  let otherOrganizer: string;
  let greeceId: string;
  let athensId: string;
  let sofiaId: string;
  let theatreId: string;
  let dramaId: string;
  let musicId: string;
  let cheap: Created;
  let middle: Created;
  let expensive: Created;
  let pending: Created;
  const inDays = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString();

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

  const details = (
    title: string,
    days: number,
    categoryId: string,
    cityId: string,
  ) => ({
    title,
    description: 'Description',
    startsAt: inDays(days),
    categoryId,
    address: { cityId, street: 'Street 1', venueName: 'Hall' },
  });

  const create = (
    title: string,
    days: number,
    price: number,
    categoryId: string,
    cityId: string,
    token = organizer,
  ) =>
    post<Created>(
      '/events',
      {
        ...details(title, days, categoryId, cityId),
        ticketTypes: [{ name: 'Normal', price, quantity: 10 }],
      },
      token,
    );

  const approve = (path: string) =>
    api(app)
      .post(`/admin/${path}/approve`)
      .set('Authorization', admin)
      .expect(200);

  const list = async (query: object = {}) => {
    const response = await api(app).get('/events').query(query).expect(200);
    return response.body as {
      items: { id: string; title: string }[];
      nextCursor: string | null;
    };
  };

  const titles = async (query: object = {}) =>
    (await list(query)).items.map((item) => item.title);

  const show = (id: string, token?: string) => {
    const request = api(app).get(`/events/${id}`);
    return token ? request.set('Authorization', token) : request;
  };

  const rename = (id: string, title: string) =>
    database.query('UPDATE events SET title = $1 WHERE id = $2', [title, id]);

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
    admin = await bearer('ADMIN');
    organizer = await bearer('ORGANIZER');
    otherOrganizer = await bearer('ORGANIZER');
    greeceId = (await post('/admin/countries', { name: 'Greece' })).id;
    const bulgariaId = (await post('/admin/countries', { name: 'Bulgaria' }))
      .id;
    athensId = (await post('/cities', { countryId: greeceId, name: 'Athens' }))
      .id;
    sofiaId = (await post('/cities', { countryId: bulgariaId, name: 'Sofia' }))
      .id;
    theatreId = (
      await post('/admin/categories', { name: 'Theatre', slug: 'theatre' })
    ).id;
    dramaId = (
      await post('/admin/categories', {
        name: 'Drama',
        slug: 'drama',
        parentId: theatreId,
      })
    ).id;
    musicId = (
      await post('/admin/categories', { name: 'Music', slug: 'music' })
    ).id;

    expensive = await create('Expensive', 30, 100, musicId, sofiaId);
    cheap = await create('Cheap', 10, 10, dramaId, athensId);
    middle = await create('Middle', 20, 50, musicId, athensId, otherOrganizer);
    const past = await create('Past', 5, 50, musicId, athensId, otherOrganizer);
    for (const event of [cheap, middle, expensive, past]) {
      await approve(`events/${event.id}`);
    }
    await database.query('UPDATE events SET starts_at = $1 WHERE id = $2', [
      inDays(-1),
      past.id,
    ]);
    pending = await create('Pending', 15, 20, musicId, athensId);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists only upcoming approved events, soonest first', async () => {
    expect(await titles()).toEqual(['Cheap', 'Middle', 'Expensive']);
  });

  it('filters the list', async () => {
    expect(await titles({ categoryId: theatreId })).toEqual(['Cheap']);
    expect(await titles({ categoryId: musicId })).toEqual([
      'Middle',
      'Expensive',
    ]);
    expect(await titles({ countryId: greeceId })).toEqual(['Cheap', 'Middle']);
    expect(await titles({ cityId: sofiaId })).toEqual(['Expensive']);
    expect(await titles({ from: inDays(15), to: inDays(25) })).toEqual([
      'Middle',
    ]);
    expect(await titles({ minPrice: 50 })).toEqual(['Middle', 'Expensive']);
    expect(await titles({ minPrice: 20, maxPrice: 60 })).toEqual(['Middle']);
  });

  it('pages through the list with a cursor', async () => {
    const first = await list({ limit: 2 });
    const second = await list({ limit: 2, cursor: first.nextCursor });

    expect(first.items.map((item) => item.title)).toEqual(['Cheap', 'Middle']);
    expect(second.items.map((item) => item.title)).toEqual(['Expensive']);
    expect(second.nextCursor).toBeNull();
  });

  it.each([
    'categoryId=abc',
    'from=2027-01-01',
    'minPrice=-1',
    'minPrice=20&maxPrice=10',
    'limit=0',
    'cursor=abc',
    'unknown=1',
  ])('rejects the query %s', async (query) => {
    await api(app).get(`/events?${query}`).expect(400);
  });

  it('shows an unapproved event only to its owner and admins', async () => {
    await show(pending.id).expect(404);
    await show(pending.id, await bearer('USER')).expect(404);
    await show(pending.id, otherOrganizer).expect(404);
    await show(pending.id, organizer).expect(200);
    await show(pending.id, admin).expect(200);
    await show(pending.id, 'Bearer wrong').expect(401);
  });

  it('serves the public view from the cache', async () => {
    const before = await show(cheap.id).expect(200);
    await rename(cheap.id, 'Renamed');
    const cached = await show(cheap.id).expect(200);
    const owner = await show(cheap.id, organizer).expect(200);
    await rename(cheap.id, 'Cheap');

    expect(before.body).not.toHaveProperty('organizerId');
    expect(cached.body.title).toBe('Cheap');
    expect(owner.body).toMatchObject({
      title: 'Renamed',
      reviewStatus: 'APPROVED',
    });
  });

  it('gives each organizer only their own events, newest first', async () => {
    const mine = async (query: object) => {
      const response = await api(app)
        .get('/organizer/events')
        .query(query)
        .set('Authorization', organizer)
        .expect(200);
      return response.body as {
        items: { title: string }[];
        nextCursor: string | null;
      };
    };
    const first = await mine({ limit: 2 });
    const second = await mine({ limit: 2, cursor: first.nextCursor });

    expect([...first.items, ...second.items].map((item) => item.title)).toEqual(
      ['Pending', 'Cheap', 'Expensive'],
    );
    expect(second.nextCursor).toBeNull();
    await api(app).get('/organizer/events').expect(401);
    await api(app)
      .get('/organizer/events')
      .set('Authorization', admin)
      .expect(403);
  });

  it('shows a newly approved event at once', async () => {
    expect(await titles()).not.toContain('Pending');

    await approve(`events/${pending.id}`);

    expect(await titles()).toEqual(['Cheap', 'Pending', 'Middle', 'Expensive']);
    await show(pending.id).expect(200);
  });

  it('shows an approved change at once', async () => {
    await show(expensive.id).expect(200);
    await titles();
    const { body: change } = await api(app)
      .put(`/events/${expensive.id}`)
      .set('Authorization', organizer)
      .send({
        ...details('Changed', 30, musicId, sofiaId),
        version: 2,
        ticketTypes: [
          { id: expensive.ticketTypes[0].id, name: 'Normal', price: 100 },
        ],
      })
      .expect(202);
    const waiting = await show(expensive.id).expect(200);

    await approve(`change-requests/${change.id}`);
    const changed = await show(expensive.id).expect(200);

    expect(waiting.body.title).toBe('Expensive');
    expect(changed.body.title).toBe('Changed');
    expect(await titles()).toContain('Changed');
  });
});
