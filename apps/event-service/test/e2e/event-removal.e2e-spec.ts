import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OutboxMessage } from '@app/messaging';
import { api, bearer, createTestApp } from './test-app.js';

describe('Event removal (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let admin: string;
  let organizer: string;
  let categoryId: string;
  let cityId: string;
  let eventId: string;
  const missingId = '00000000-0000-4000-8000-000000000000';

  const post = async (url: string, body: object, token = admin) => {
    const response = await api(app)
      .post(url)
      .set('Authorization', token)
      .send(body);
    expect(response.status).toBeLessThan(300);
    return response.body as { id: string };
  };

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
    admin = await bearer('ADMIN');
    organizer = await bearer('ORGANIZER');
    const { id: countryId } = await post('/admin/countries', { name: 'Italy' });
    cityId = (await post('/cities', { countryId, name: 'Rome' })).id;
    categoryId = (
      await post('/admin/categories', { name: 'Opera', slug: 'opera' })
    ).id;
  });

  beforeEach(async () => {
    const event = await post(
      '/events',
      {
        title: 'Concert',
        description: 'Open air',
        startsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        categoryId,
        address: { cityId, street: 'Street 1', venueName: 'Hall' },
        ticketTypes: [{ name: 'VIP', price: 80, quantity: 100 }],
      },
      organizer,
    );
    eventId = event.id;
    await post(`/admin/events/${eventId}/approve`, {});
  });

  afterAll(async () => {
    await app.close();
  });

  const cancel = (auth = organizer, id = eventId, body: object = {}) =>
    api(app)
      .delete(`/events/${id}`)
      .set('Authorization', auth)
      .send({ reason: 'Rain', ...body });

  const takeDown = (auth = admin, id = eventId) =>
    api(app)
      .delete(`/admin/events/${id}`)
      .set('Authorization', auth)
      .send({ reason: 'Rules' });

  const messages = () =>
    database
      .getRepository(OutboxMessage)
      .findBy({ topic: 'event-deleted', messageKey: eventId });

  const listed = async () => {
    const response = await api(app).get('/events').expect(200);
    return JSON.stringify(response.body).includes(eventId);
  };

  const pass = () =>
    database.query(
      `UPDATE events SET starts_at = now() - interval '1 day' WHERE id = $1`,
      [eventId],
    );

  it('lets the organizer cancel the event', async () => {
    expect(await listed()).toBe(true);

    await cancel().expect(204);

    expect(await listed()).toBe(false);
    expect(await messages()).toMatchObject([
      { payload: { reason: 'Rain', removedBy: 'ORGANIZER' } },
    ]);
  });

  it('lets an admin take down the event', async () => {
    await takeDown().expect(204);

    expect(await listed()).toBe(false);
    expect(await messages()).toMatchObject([
      { payload: { reason: 'Rules', removedBy: 'ADMIN' } },
    ]);
  });

  it('returns 404 for a removed or unknown event', async () => {
    await cancel().expect(204);

    await cancel().expect(404);
    await takeDown().expect(404);
    await takeDown(admin, missingId).expect(404);

    expect(await messages()).toHaveLength(1);
  });

  it('does not let the organizer cancel a past event', async () => {
    await pass();

    await cancel().expect(409);
    await takeDown().expect(204);
  });

  it('allows only the owner and admins', async () => {
    await api(app).delete(`/events/${eventId}`).expect(401);
    await cancel(await bearer('ORGANIZER')).expect(403);
    await cancel(await bearer('USER')).expect(403);
    await takeDown(organizer).expect(403);

    expect(await messages()).toHaveLength(0);
  });

  it('returns 400 without a reason', async () => {
    await cancel(organizer, eventId, { reason: '   ' }).expect(400);
    await cancel(organizer, eventId, { reason: 'a'.repeat(501) }).expect(400);
  });
});
