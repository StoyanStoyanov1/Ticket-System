import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../src/configure-app.js';
import { UserServiceModule } from '../../src/user-service.module.js';

export async function createTestApp() {
  const module = await Test.createTestingModule({
    imports: [UserServiceModule],
  }).compile();
  const app = module.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

export const api = (app: INestApplication) => request(app.getHttpServer());

export async function login(
  app: INestApplication,
  email: string,
  password = 'Parola1!',
) {
  const response = await api(app)
    .post('/auth/login')
    .send({ email, password })
    .expect(200);
  return response.body as { accessToken: string; refreshToken: string };
}

export async function registerAndLogin(app: INestApplication, email: string) {
  await api(app)
    .post('/auth/register')
    .send({ email, password: 'Parola1!', name: 'Test' })
    .expect(201);
  return login(app, email);
}

export const bearer = (token: string) => `Bearer ${token}`;
