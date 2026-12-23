import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, bearer, createTestApp } from './test-app.js';

describe('Categories (e2e)', () => {
  let app: INestApplication;
  let admin: string;

  beforeAll(async () => {
    app = await createTestApp();
    admin = await bearer('ADMIN');
  });

  afterAll(async () => {
    await app.close();
  });

  const create = (body: object, token = admin) =>
    api(app).post('/admin/categories').set('Authorization', token).send(body);

  it('lets only admins create categories', async () => {
    const body = { name: 'Sport', slug: 'sport' };

    await api(app).post('/admin/categories').send(body).expect(401);
    await create(body, await bearer('ORGANIZER')).expect(403);
  });

  it('builds a tree with at most two levels', async () => {
    const music = await create({ name: 'Music', slug: 'music' }).expect(201);
    const rock = await create({
      name: 'Rock',
      slug: 'rock',
      parentId: music.body.id,
    }).expect(201);

    await create({
      name: 'Punk',
      slug: 'punk',
      parentId: rock.body.id,
    }).expect(400);
    await create({ name: 'Other', slug: 'music' }).expect(409);
    await create({ name: 'Bad', slug: 'Bad Slug' }).expect(400);

    const tree = await api(app).get('/categories').expect(200);
    expect(tree.body).toMatchObject([
      { slug: 'music', children: [{ slug: 'rock' }] },
    ]);
  });
});
