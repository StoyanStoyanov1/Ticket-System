import { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api,
  bearer,
  createTestApp,
  login,
  registerAndLogin,
} from './test-app.js';

describe('Authentication (e2e)', () => {
  let app: INestApplication;
  const user = { email: 'ivan@test.local', password: 'Parola1!', name: 'Ivan' };

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports a healthy database', async () => {
    await api(app).get('/health').expect(200);
  });

  it('registers a user once', async () => {
    const response = await api(app)
      .post('/auth/register')
      .send(user)
      .expect(201);

    expect(response.body).toMatchObject({ email: user.email, role: 'USER' });
    expect(response.body).not.toHaveProperty('passwordHash');
    await api(app).post('/auth/register').send(user).expect(409);
  });

  it('rejects invalid registration data', async () => {
    await api(app)
      .post('/auth/register')
      .send({ ...user, email: 'x@test.local', role: 'ADMIN' })
      .expect(400);
    await api(app).post('/auth/register').send({}).expect(400);
  });

  it('logs in and returns the profile', async () => {
    const { accessToken } = await login(app, user.email);

    const response = await api(app)
      .get('/users/me')
      .set('Authorization', bearer(accessToken))
      .expect(200);

    expect(response.body).toMatchObject({
      email: user.email,
      name: 'Ivan',
      role: 'USER',
    });
  });

  it('answers the same way for a wrong password and an unknown email', async () => {
    const wrong = await api(app)
      .post('/auth/login')
      .send({ email: user.email, password: 'Parola2!' })
      .expect(401);
    const unknown = await api(app)
      .post('/auth/login')
      .send({ email: 'nobody@test.local', password: 'Parola1!' })
      .expect(401);

    expect(wrong.body).toEqual(unknown.body);
  });

  it('protects the profile', async () => {
    await api(app).get('/users/me').expect(401);
    await api(app)
      .get('/users/me')
      .set('Authorization', 'Bearer abc')
      .expect(401);
  });

  it('rotates the refresh token', async () => {
    const { refreshToken } = await login(app, user.email);

    const rotated = await api(app)
      .post('/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    await api(app).post('/auth/refresh').send({ refreshToken }).expect(401);
    await api(app)
      .post('/auth/refresh')
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(200);
  });

  it('lets only one of two parallel refreshes succeed', async () => {
    const { refreshToken } = await login(app, user.email);
    const refresh = () => api(app).post('/auth/refresh').send({ refreshToken });

    const responses = await Promise.all([refresh(), refresh()]);

    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 401]);
  });

  it('revokes the refresh token on logout, only for its owner', async () => {
    const owner = await login(app, user.email);
    const other = await registerAndLogin(app, 'other@test.local');
    const logout = (accessToken: string) =>
      api(app)
        .post('/auth/logout')
        .set('Authorization', bearer(accessToken))
        .send({ refreshToken: owner.refreshToken });

    await logout(other.accessToken).expect(204);
    const rotated = await api(app)
      .post('/auth/refresh')
      .send({ refreshToken: owner.refreshToken })
      .expect(200);
    await api(app)
      .post('/auth/logout')
      .set('Authorization', bearer(rotated.body.accessToken))
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(204);
    await api(app)
      .post('/auth/refresh')
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(401);
  });
});
