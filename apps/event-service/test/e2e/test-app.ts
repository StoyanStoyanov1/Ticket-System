import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Redis } from 'ioredis';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../../src/configure-app.js';
import { EventServiceModule } from '../../src/event-service.module.js';

async function flushTestCache() {
  const redis = new Redis(process.env.REDIS_URL!);
  await redis.flushdb();
  await redis.quit();
}

export async function createTestApp() {
  await flushTestCache();
  const module = await Test.createTestingModule({
    imports: [EventServiceModule],
  }).compile();
  const app = module.createNestApplication();
  configureApp(app);
  await app.init();
  await app
    .get<DataSource>(getDataSourceToken())
    .query(
      'TRUNCATE event_change_requests, ticket_types, events, addresses, cities, countries, categories CASCADE',
    );
  return app;
}

export const api = (app: INestApplication) => request(app.getHttpServer());

export async function bearer(role: 'USER' | 'ORGANIZER' | 'ADMIN') {
  const token = await new JwtService().signAsync(
    { sub: randomUUID(), role },
    {
      privateKey: Buffer.from(
        process.env.JWT_PRIVATE_KEY!,
        'base64',
      ).toString(),
      algorithm: 'RS256',
      expiresIn: '15m',
    },
  );
  return `Bearer ${token}`;
}
