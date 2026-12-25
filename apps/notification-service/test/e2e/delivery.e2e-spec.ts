import { randomUUID } from 'node:crypto';
import { INestApplication, Logger } from '@nestjs/common';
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
import { NotificationSenderService } from '../../src/delivery/notification-sender.service.js';
import {
  Notification,
  NotificationStatus,
} from '../../src/notifications/notification.entity.js';
import { createTestApp, FakeMailer, receive, truncate } from './test-app.js';

describe('Delivery (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let sender: NotificationSenderService;
  const mailer = new FakeMailer();
  const userId = randomUUID();
  const booking = {
    userId,
    eventTitle: 'Concert',
    startsAt: '2030-07-10T17:00:00Z',
    ticketName: 'VIP',
    quantity: 2,
    unitPrice: '80.00',
  };

  beforeAll(async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    app = await createTestApp(mailer);
    database = app.get<DataSource>(getDataSourceToken());
    sender = app.get(NotificationSenderService);
  });

  beforeEach(async () => {
    await truncate(app);
    mailer.sent = [];
    mailer.failing = false;
  });

  afterAll(async () => {
    await app.close();
    vi.restoreAllMocks();
  });

  const register = () =>
    receive(app, 'user-registered', {
      userId,
      email: 'ivan@example.com',
      name: 'Ivan',
    });
  const stored = () =>
    database.getRepository(Notification).findOneByOrFail({ userId });
  const makeDue = () =>
    database
      .getRepository(Notification)
      .update({ userId }, { nextAttemptAt: new Date(Date.now() - 1000) });

  it('waits for the contact of the user', async () => {
    await receive(app, 'ticket-booked', booking);

    expect(await sender.sendPending()).toBe(0);
    await register();
    expect(await sender.sendPending()).toBe(1);

    expect(mailer.sent).toMatchObject([
      {
        to: 'ivan@example.com',
        subject: 'Your booking for Concert is confirmed',
      },
    ]);
    expect(await stored()).toMatchObject({
      status: NotificationStatus.SENT,
      attempts: 1,
    });
    expect((await stored()).sentAt).toBeInstanceOf(Date);
    expect(await sender.sendPending()).toBe(0);
  });

  it('sends every email once when two senders run together', async () => {
    await register();
    for (let i = 0; i < 10; i++) {
      await receive(app, 'ticket-booked', booking);
    }

    await Promise.all([sender.sendPending(), sender.sendPending()]);

    expect(mailer.sent).toHaveLength(10);
  });

  it('retries with growing delays and fails after five attempts', async () => {
    await register();
    await receive(app, 'ticket-booked', booking);
    mailer.failing = true;

    for (const [index, minutes] of [1, 5, 15, 60].entries()) {
      const before = Date.now();
      await sender.sendPending();

      const notification = await stored();
      expect(notification).toMatchObject({
        status: NotificationStatus.PENDING,
        attempts: index + 1,
      });
      const delay = notification.nextAttemptAt.getTime() - before;
      expect(Math.round(delay / 60_000)).toBe(minutes);
      expect(await sender.sendPending()).toBe(0);
      await makeDue();
    }
    await sender.sendPending();

    expect(await stored()).toMatchObject({
      status: NotificationStatus.FAILED,
      attempts: 5,
    });
    await makeDue();
    expect(await sender.sendPending()).toBe(0);
  });

  it('sends a booking email before older bulk emails', async () => {
    await register();
    const categoryId = randomUUID();
    await database.query(
      'INSERT INTO favorite_categories (user_id, category_id) VALUES ($1, $2)',
      [userId, categoryId],
    );
    await receive(app, 'event-created', {
      eventId: randomUUID(),
      organizerId: randomUUID(),
      title: 'Festival',
      startsAt: '2030-07-10T17:00:00Z',
      categoryIds: [categoryId],
    });
    await receive(app, 'ticket-booked', booking);

    await sender.sendPending();

    expect(mailer.sent.map(({ subject }) => subject)).toEqual([
      'Your booking for Concert is confirmed',
      'New event: Festival',
    ]);
  });
});
