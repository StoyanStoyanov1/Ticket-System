import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { BookingServiceModule } from '../../src/booking-service.module.js';
import { configureApp } from '../../src/configure-app.js';

export async function createTestApp() {
  const module = await Test.createTestingModule({
    imports: [BookingServiceModule],
  }).compile();
  const app = module.createNestApplication();
  configureApp(app);
  await app.init();
  await app
    .get<DataSource>(getDataSourceToken())
    .query(
      'TRUNCATE ticket_inventory, bookings, outbox_messages, closed_events',
    );
  return app;
}

export const api = (app: INestApplication) => request(app.getHttpServer());

export async function bearer(
  userId: string = randomUUID(),
  role: 'USER' | 'ORGANIZER' | 'ADMIN' = 'USER',
) {
  const token = await new JwtService().signAsync(
    { sub: userId, role },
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
