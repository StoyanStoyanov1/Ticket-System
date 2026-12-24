import { INestApplication } from '@nestjs/common';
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
    .query('TRUNCATE ticket_inventory');
  return app;
}

export const api = (app: INestApplication) => request(app.getHttpServer());
