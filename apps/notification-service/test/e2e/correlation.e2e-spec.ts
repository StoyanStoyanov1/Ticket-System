import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { KafkaConsumerService } from '@app/messaging';
import { currentCorrelationId } from '@app/observability';
import { NotificationSenderService } from '../../src/delivery/notification-sender.service.js';
import type { Email } from '../../src/delivery/mailer.js';
import { Notification } from '../../src/notifications/notification.entity.js';
import {
  api,
  createTestApp,
  FakeMailer,
  receive,
  truncate,
} from './test-app.js';

class TracingMailer extends FakeMailer {
  ids: (string | undefined)[] = [];

  override async send(email: Email) {
    this.ids.push(currentCorrelationId());
    await super.send(email);
  }
}

describe('Correlation id (e2e)', () => {
  let app: INestApplication;
  const mailer = new TracingMailer();
  const userId = randomUUID();

  beforeAll(async () => {
    app = await createTestApp(mailer);
  });

  beforeEach(async () => {
    await truncate(app);
    mailer.ids = [];
  });

  afterAll(async () => {
    await app.close();
  });

  it('follows a message to the sent email', async () => {
    await receive(app, 'user-registered', {
      userId,
      email: 'ivan@example.com',
      name: 'Ivan',
    });
    const value = JSON.stringify({
      messageId: randomUUID(),
      occurredAt: new Date().toISOString(),
      correlationId: 'e2e-request-0002',
      data: {
        userId,
        eventTitle: 'Concert',
        startsAt: '2030-07-10T17:00:00Z',
        ticketName: 'VIP',
        quantity: 1,
        unitPrice: '80.00',
      },
    });

    await app
      .get(KafkaConsumerService)
      .process(
        'ticket-booked',
        { key: null, value: Buffer.from(value) },
        async () => {},
      );
    await app.get(NotificationSenderService).sendPending();

    const stored = await app
      .get<DataSource>(getDataSourceToken())
      .getRepository(Notification)
      .find();
    expect(stored.map(({ correlationId }) => correlationId)).toEqual([
      'e2e-request-0002',
    ]);
    expect(mailer.ids).toEqual(['e2e-request-0002']);
  });

  it('counts the unsent notifications', async () => {
    const response = await api(app).get('/metrics').expect(200);

    expect(response.text).toContain('notifications_unsent{status="PENDING"} 0');
    expect(response.text).toContain('notifications_unsent{status="FAILED"} 0');
  });
});
