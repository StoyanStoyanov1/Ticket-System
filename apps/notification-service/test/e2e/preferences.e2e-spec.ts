import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { api, bearer, createTestApp, truncate } from './test-app.js';

describe('User preferences (e2e)', () => {
  let app: INestApplication;
  const userId = randomUUID();
  const music = randomUUID();
  const rock = randomUUID();
  const jazz = randomUUID();
  const path = `/preferences/${userId}`;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    token = await bearer(userId);
  });

  beforeEach(async () => {
    await truncate(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const read = (authorization = token) =>
    api(app).get(path).set('Authorization', authorization);
  const replace = (body: object, authorization = token) =>
    api(app).put(path).set('Authorization', authorization).send(body);
  const stored = async () =>
    ((await read().expect(200)).body.categoryIds as string[]).sort();

  it('needs a token', async () => {
    await api(app).get(path).expect(401);
    await api(app).put(path).send({ categoryIds: [] }).expect(401);
  });

  it('replaces the whole list', async () => {
    await replace({ categoryIds: [music, rock] }).expect(200);

    const response = await replace({ categoryIds: [rock, jazz] }).expect(200);

    expect(response.body.userId).toBe(userId);
    expect(await stored()).toEqual([rock, jazz].sort());

    await replace({ categoryIds: [] }).expect(200);
    expect(await stored()).toEqual([]);
  });

  it('stores a repeated category once', async () => {
    await replace({
      categoryIds: [music, music, music.toUpperCase()],
    }).expect(200);

    expect(await stored()).toEqual([music]);
  });

  it('shares the list with the favorite categories', async () => {
    await api(app)
      .put(`/notifications/favorite-categories/${music}`)
      .set('Authorization', token)
      .expect(204);

    expect(await stored()).toEqual([music]);
  });

  it('rejects invalid bodies and keeps the list', async () => {
    await replace({ categoryIds: [music] }).expect(200);
    const tooMany = Array.from({ length: 51 }, () => randomUUID());

    for (const body of [
      {},
      { categoryIds: music },
      { categoryIds: ['music'] },
      { categoryIds: tooMany },
    ]) {
      await replace(body).expect(400);
    }

    expect(await stored()).toEqual([music]);
  });

  it('lets an admin read but not change the list of another user', async () => {
    const admin = await bearer(randomUUID(), 'ADMIN');

    await read(admin).expect(200);
    await replace({ categoryIds: [music] }, admin).expect(403);
    await read(await bearer()).expect(403);
    await replace({ categoryIds: [music] }, await bearer()).expect(403);
  });
});
