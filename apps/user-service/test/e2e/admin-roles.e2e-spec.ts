import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  bearer,
  createTestApp,
  login,
  registerAndLogin,
} from './test-app.js';

describe('Admin roles (e2e)', () => {
  let app: INestApplication;
  let primary: { token: string; id: string };

  const me = async (token: string) => {
    const response = await api(app)
      .get('/users/me')
      .set('Authorization', bearer(token))
      .expect(200);
    return response.body as { id: string; role: string };
  };

  const user = async (email: string) => {
    const { accessToken } = await registerAndLogin(app, email);
    return { token: accessToken, id: (await me(accessToken)).id, email };
  };

  const grant = (token: string, id: string) =>
    api(app)
      .post(`/admin/users/${id}/admin-role`)
      .set('Authorization', bearer(token));

  const revoke = (token: string, id: string) =>
    api(app)
      .delete(`/admin/users/${id}/admin-role`)
      .set('Authorization', bearer(token));

  const admin = async (email: string) => {
    const created = await user(email);
    await grant(primary.token, created.id).expect(204);
    const { accessToken } = await login(app, email);
    return { ...created, token: accessToken };
  };

  beforeAll(async () => {
    app = await createTestApp();
    const { accessToken } = await login(app, 'admin@test.local', 'Admin123!');
    primary = { token: accessToken, id: (await me(accessToken)).id };
  });

  afterAll(async () => {
    await app.close();
  });

  it('lets only the primary admin make a user an admin', async () => {
    const second = await admin('roles-second@test.local');
    const third = await user('roles-third@test.local');

    await grant(second.token, third.id).expect(403);
    expect((await me(third.token)).role).toBe('USER');

    await grant(primary.token, third.id).expect(204);
    expect((await me(third.token)).role).toBe('ADMIN');
    await grant(primary.token, third.id).expect(409);
  });

  it('does not let a user grant the role', async () => {
    const plain = await user('roles-plain@test.local');

    await grant(plain.token, plain.id).expect(403);
  });

  it('lets only the primary admin remove admins', async () => {
    const first = await admin('roles-first@test.local');
    const other = await admin('roles-other@test.local');

    await revoke(first.token, other.id).expect(403);
    await revoke(first.token, primary.id).expect(403);
    await revoke(primary.token, other.id).expect(204);

    expect((await me(other.token)).role).toBe('USER');
  });

  it('keeps the primary admin', async () => {
    await revoke(primary.token, primary.id).expect(409);
  });

  it('stops a removed admin from granting with an old token', async () => {
    const removed = await admin('roles-removed@test.local');
    const target = await user('roles-target@test.local');
    await revoke(primary.token, removed.id).expect(204);

    await grant(removed.token, target.id).expect(403);
  });

  it('returns 404 for an unknown user', async () => {
    await grant(primary.token, '00000000-0000-4000-8000-000000000000').expect(
      404,
    );
  });
});
