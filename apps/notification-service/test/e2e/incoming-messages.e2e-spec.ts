import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Contact } from '../../src/contacts/contact.entity.js';
import {
  Notification,
  NotificationStatus,
} from '../../src/notifications/notification.entity.js';
import { createTestApp, receive, truncate } from './test-app.js';

describe('Incoming messages (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  const userId = randomUUID();
  const user = { userId, email: 'ivan@example.com', name: 'Ivan' };

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
  });

  beforeEach(async () => {
    await truncate(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const contacts = () => database.getRepository(Contact).find();
  const notifications = () => database.getRepository(Notification).find();

  it('keeps the newest data of a user', async () => {
    await receive(app, 'user-registered', user, {
      occurredAt: '2026-01-01T00:00:00Z',
    });
    await receive(
      app,
      'user-updated',
      { ...user, name: 'Ivan Petrov' },
      { occurredAt: '2026-01-03T00:00:00Z' },
    );
    await receive(
      app,
      'user-updated',
      { ...user, name: 'Old name' },
      { occurredAt: '2026-01-02T00:00:00Z' },
    );

    expect(await contacts()).toMatchObject([
      { userId, email: 'ivan@example.com', name: 'Ivan Petrov' },
    ]);
  });

  it.each([
    ['ticket-booked', { userId }],
    ['ticket-cancelled', { userId }],
    ['event-reviewed', { organizerId: userId }],
    ['organizer-request-reviewed', { userId }],
  ])('records a pending notification for %s', async (topic, data) => {
    await receive(app, topic, data);

    expect(await notifications()).toMatchObject([
      {
        userId,
        type: topic,
        payload: data,
        status: NotificationStatus.PENDING,
        attempts: 0,
      },
    ]);
  });

  it('records a repeated message once', async () => {
    const messageId = randomUUID();

    await receive(app, 'ticket-booked', { userId }, { messageId });
    await receive(app, 'ticket-booked', { userId }, { messageId });

    expect(await notifications()).toHaveLength(1);
  });
});
