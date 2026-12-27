import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OutboxMessage } from '@app/messaging';
import {
  api,
  bearer,
  createTestApp,
  login,
  registerAndLogin,
} from './test-app.js';

describe('User outbox (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let admin: string;

  const user = (email: string) => ({
    email,
    password: 'Parola1!',
    name: 'Test',
  });

  const rows = () =>
    database
      .getRepository(OutboxMessage)
      .find({ order: { createdAt: 'ASC', id: 'ASC' } });

  const apply = async (token: string) => {
    const response = await api(app)
      .post('/organizer-requests')
      .set('Authorization', bearer(token))
      .send({
        organizationName: 'Org',
        eik: '831650349',
        phone: '+359888123456',
        description: 'We organise concerts',
      })
      .expect(201);
    return response.body.id as string;
  };

  const review = (id: string, action: string, body: object = {}) =>
    api(app)
      .post(`/admin/organizer-requests/${id}/${action}`)
      .set('Authorization', admin)
      .send(body);

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
    admin = bearer(
      (await login(app, 'admin@test.local', 'Admin123!')).accessToken,
    );
  });

  beforeEach(async () => {
    await database.query('TRUNCATE outbox_messages');
  });

  afterAll(async () => {
    await app.close();
  });

  it('writes user-registered once without the password', async () => {
    const body = user('outbox-registered@example.com');
    const response = await api(app)
      .post('/auth/register')
      .send(body)
      .expect(201);
    await api(app).post('/auth/register').send(body).expect(409);

    expect(await rows()).toEqual([
      expect.objectContaining({
        topic: 'user-registered',
        messageKey: response.body.id,
        publishedAt: null,
        payload: {
          userId: response.body.id,
          email: body.email,
          name: body.name,
        },
      }),
    ]);
  });

  it('creates no user when the message cannot be stored', async () => {
    const body = user('outbox-failed@example.com');
    await database.query('ALTER TABLE outbox_messages RENAME TO outbox_hidden');

    try {
      await api(app).post('/auth/register').send(body).expect(500);
    } finally {
      await database.query(
        'ALTER TABLE outbox_hidden RENAME TO outbox_messages',
      );
    }

    await api(app).post('/auth/register').send(body).expect(201);
  });

  it('writes the decision about each organizer request once', async () => {
    const { accessToken } = await registerAndLogin(
      app,
      'outbox-organizer@example.com',
    );
    await database.query('TRUNCATE outbox_messages');
    const rejected = await apply(accessToken);
    await review(rejected, 'reject', { reason: 'No' }).expect(200);
    const approved = await apply(accessToken);
    await review(approved, 'approve').expect(200);
    await review(approved, 'approve').expect(409);

    expect((await rows()).map((row) => row.payload)).toEqual([
      expect.objectContaining({ decision: 'REJECTED', reason: 'No' }),
      expect.objectContaining({ decision: 'APPROVED', reason: null }),
    ]);
  });
});
