import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { KafkaConsumerService } from '@app/messaging';
import { configureApp } from '../../src/configure-app.js';
import { Mailer, type Email } from '../../src/delivery/mailer.js';
import { NotificationServiceModule } from '../../src/notification-service.module.js';

export class FakeMailer extends Mailer {
  sent: Email[] = [];
  failing = false;

  async send(email: Email) {
    if (this.failing) {
      throw new Error('The mail server is down');
    }
    this.sent.push(email);
  }
}

export async function createTestApp(mailer = new FakeMailer()) {
  const module = await Test.createTestingModule({
    imports: [NotificationServiceModule],
  })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .compile();
  const app = module.createNestApplication();
  configureApp(app);
  await app.init();
  await truncate(app);
  return app;
}

export const truncate = (app: INestApplication) =>
  app
    .get<DataSource>(getDataSourceToken())
    .query('TRUNCATE contacts, notifications, favorite_categories');

export const api = (app: INestApplication) => request(app.getHttpServer());

export const receive = (
  app: INestApplication,
  topic: string,
  data: object,
  {
    messageId = randomUUID() as string,
    occurredAt = new Date().toISOString(),
  } = {},
) =>
  app.get(KafkaConsumerService).process(
    topic,
    {
      key: null,
      value: Buffer.from(JSON.stringify({ messageId, occurredAt, data })),
    },
    async () => {},
  );

export async function bearer(
  userId: string = randomUUID(),
  role: 'USER' | 'ADMIN' = 'USER',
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
