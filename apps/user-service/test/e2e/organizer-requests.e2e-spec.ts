import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  bearer,
  createTestApp,
  login,
  registerAndLogin,
} from './test-app.js';

describe('Organizer requests (e2e)', () => {
  let app: INestApplication;
  let admin: string;
  const form = {
    organizationName: 'Firma',
    eik: '123456786',
    phone: '+359888123456',
    description: 'Concerts',
  };
  const missingId = '00000000-0000-4000-8000-000000000000';

  beforeAll(async () => {
    app = await createTestApp();
    admin = (await login(app, 'admin@test.local', 'Admin123!')).accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  const submit = (token: string, body: object = form) =>
    api(app)
      .post('/organizer-requests')
      .set('Authorization', bearer(token))
      .send(body);

  const review = (
    token: string,
    id: string,
    action: 'approve' | 'reject',
    body: object = {},
  ) =>
    api(app)
      .post(`/admin/organizer-requests/${id}/${action}`)
      .set('Authorization', bearer(token))
      .send(body);

  const removeRole = (token: string, userId: string) =>
    api(app)
      .delete(`/admin/users/${userId}/organizer-role`)
      .set('Authorization', bearer(token));

  const roleOf = async (token: string) => {
    const response = await api(app)
      .get('/users/me')
      .set('Authorization', bearer(token));
    return response.body.role;
  };

  it('validates the request and keeps only one pending', async () => {
    const { accessToken } = await registerAndLogin(app, 'pending@test.local');

    await submit(accessToken, { ...form, eik: '123456789' }).expect(400);
    await submit(accessToken).expect(201);
    await submit(accessToken).expect(409);
  });

  it('does not let an admin apply', async () => {
    await submit(admin).expect(403);
  });

  it('keeps the admin endpoints closed for users', async () => {
    const { accessToken } = await registerAndLogin(app, 'curious@test.local');

    await api(app).get('/admin/organizer-requests').expect(401);
    await api(app)
      .get('/admin/organizer-requests')
      .set('Authorization', bearer(accessToken))
      .expect(403);
    await review(accessToken, missingId, 'approve').expect(403);
    await removeRole(accessToken, missingId).expect(403);
  });

  it('goes from request to organizer and back', async () => {
    const user = await registerAndLogin(app, 'organizer@test.local');
    const created = await submit(user.accessToken).expect(201);
    const list = await api(app)
      .get('/admin/organizer-requests?status=PENDING&limit=100')
      .set('Authorization', bearer(admin))
      .expect(200);
    const listed = list.body.items.find(
      (item: { id: string }) => item.id === created.body.id,
    );

    await review(admin, created.body.id, 'approve').expect(200);
    await review(admin, created.body.id, 'approve').expect(409);
    const refreshed = await api(app)
      .post('/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(200);
    expect(await roleOf(refreshed.body.accessToken)).toBe('ORGANIZER');

    await removeRole(admin, listed.userId).expect(204);
    await removeRole(admin, listed.userId).expect(409);
    expect(await roleOf(refreshed.body.accessToken)).toBe('USER');
  });

  it('rejects a request with a reason', async () => {
    const { accessToken } = await registerAndLogin(app, 'rejected@test.local');
    const created = await submit(accessToken).expect(201);

    await review(admin, created.body.id, 'reject').expect(400);
    await review(admin, created.body.id, 'reject', {
      reason: 'Bad EIK',
    }).expect(200);

    const own = await api(app)
      .get('/organizer-requests/me')
      .set('Authorization', bearer(accessToken))
      .expect(200);
    expect(own.body[0]).toMatchObject({
      status: 'REJECTED',
      rejectReason: 'Bad EIK',
    });
    await submit(accessToken).expect(201);
  });

  it('answers 404 for unknown records', async () => {
    await review(admin, missingId, 'approve').expect(404);
    await removeRole(admin, missingId).expect(404);
  });
});
