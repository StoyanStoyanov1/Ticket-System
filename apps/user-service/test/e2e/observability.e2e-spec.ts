import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OutboxMessage } from '@app/messaging';
import { api, createTestApp } from './test-app.js';

describe('Observability (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports the database and Kafka', async () => {
    const response = await api(app).get('/health').expect(200);

    expect(response.body.database).toBe('up');
    expect(['up', 'down']).toContain(response.body.kafka);
    expect(response.body.status).toBe(
      response.body.kafka === 'up' ? 'ok' : 'degraded',
    );
  });

  it('exposes request and outbox metrics', async () => {
    await api(app).get('/users/me').expect(401);
    await api(app).get('/no-such-path').expect(404);

    const response = await api(app).get('/metrics').expect(200);

    expect(response.text).toContain('route="/users/me",status="401"');
    expect(response.text).toContain('route="unmatched",status="404"');
    expect(response.text).not.toContain('no-such-path');
    expect(response.text).toMatch(/^outbox_pending_messages \d+$/m);
  });

  it('returns a request id', async () => {
    const response = await api(app).get('/health');

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('stores the request id with the outgoing message', async () => {
    await database.query('TRUNCATE outbox_messages');

    await api(app)
      .post('/auth/register')
      .set('X-Request-Id', 'e2e-request-0001')
      .send({
        email: `trace-${Date.now()}@example.com`,
        password: 'Parola1!',
        name: 'Test',
      })
      .expect(201);

    const rows = await database.getRepository(OutboxMessage).find();
    expect(rows.map(({ correlationId }) => correlationId)).toEqual([
      'e2e-request-0001',
    ]);
  });
});
