import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Notification } from '../../src/notifications/notification.entity.js';
import { api, bearer, createTestApp, receive, truncate } from './test-app.js';

const path = '/notifications/favorite-categories';

describe('Favorite categories (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  const userId = randomUUID();
  const music = randomUUID();
  const rock = randomUUID();
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
    token = await bearer(userId);
  });

  beforeEach(async () => {
    await truncate(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const list = async (authorization = token) => {
    const response = await api(app)
      .get(path)
      .set('Authorization', authorization)
      .expect(200);
    return response.body.categoryIds as string[];
  };
  const follow = (categoryId: string, authorization = token) =>
    api(app).put(`${path}/${categoryId}`).set('Authorization', authorization);
  const unfollow = (categoryId: string) =>
    api(app).delete(`${path}/${categoryId}`).set('Authorization', token);

  const newEvent = (categoryIds?: string[], organizerId = randomUUID()) => ({
    eventId: randomUUID(),
    organizerId,
    title: 'Festival',
    startsAt: '2030-07-10T17:00:00Z',
    ticketTypes: [],
    version: 1,
    categoryIds,
  });
  const notified = async () =>
    (await database.getRepository(Notification).find())
      .map((notification) => notification.userId)
      .sort();

  it('needs a token', async () => {
    await api(app).get(path).expect(401);
    await api(app).put(`${path}/${music}`).expect(401);
    await api(app).delete(`${path}/${music}`).expect(401);
  });

  it('adds and removes a category, also when repeated', async () => {
    await follow(music).expect(204);
    await follow(music).expect(204);
    expect(await list()).toEqual([music]);

    await unfollow(music).expect(204);
    await unfollow(music).expect(204);
    expect(await list()).toEqual([]);
  });

  it('keeps the categories of each user apart', async () => {
    await follow(music).expect(204);

    expect(await list(await bearer())).toEqual([]);
  });

  it('rejects an id that is not a UUID', async () => {
    await follow('music').expect(400);
  });

  it('allows at most 50 categories, also when added together', async () => {
    for (let i = 0; i < 49; i++) {
      await follow(randomUUID()).expect(204);
    }

    const responses = await Promise.all([
      follow(randomUUID()),
      follow(randomUUID()),
    ]);

    expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual(
      [204, 409],
    );
    expect(await list()).toHaveLength(50);
  });

  it('notifies every follower once, except the organizer', async () => {
    const organizer = randomUUID();
    const fan = randomUUID();
    await follow(music).expect(204);
    await follow(rock).expect(204);
    await follow(music, await bearer(fan)).expect(204);
    await follow(music, await bearer(organizer)).expect(204);
    await follow(randomUUID(), await bearer()).expect(204);
    const event = newEvent([rock, music], organizer);
    const meta = { messageId: randomUUID() };

    await receive(app, 'event-created', event, meta);
    await receive(app, 'event-created', event, meta);

    expect(await notified()).toEqual([userId, fan].sort());
    const [stored] = await database.getRepository(Notification).find();
    expect(stored).toMatchObject({
      type: 'event-created',
      priority: 1,
      payload: { eventId: event.eventId, title: 'Festival' },
    });
  });

  it('ignores an old message without categories', async () => {
    await follow(music).expect(204);

    await receive(app, 'event-created', newEvent());

    expect(await notified()).toEqual([]);
  });
});
