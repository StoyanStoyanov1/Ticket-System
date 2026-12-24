import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OutboxMessage } from '@app/messaging';
import { BookingOrmEntity } from '../../src/bookings/infrastructure/booking.orm-entity.js';
import { SyncInventory } from '../../src/inventory/application/sync-inventory.js';
import { TicketInventoryOrmEntity } from '../../src/inventory/infrastructure/ticket-inventory.orm-entity.js';
import { api, bearer } from './test-app.js';

export async function openEvent(app: INestApplication) {
  const database = app.get<DataSource>(getDataSourceToken());
  await database.query(
    'TRUNCATE ticket_inventory, bookings, outbox_messages, closed_events',
  );
  const eventId = randomUUID();
  const organizerId = randomUUID();
  const ticketTypeId = randomUUID();
  const snapshot = {
    eventId,
    organizerId,
    title: 'Concert',
    startsAt: '2030-07-10T20:00:00.000Z',
    version: 1,
    ticketTypes: [
      { id: ticketTypeId, name: 'VIP', price: '80.00', quantity: 10 },
    ],
  };
  await app.get(SyncInventory).execute(snapshot);
  const inventories = database.getRepository(TicketInventoryOrmEntity);

  return {
    database,
    eventId,
    organizerId,
    ticketTypeId,
    snapshot,
    book: async (quantity: number, auth?: string) =>
      api(app)
        .post('/bookings')
        .set('Authorization', auth ?? (await bearer()))
        .set('Idempotency-Key', randomUUID())
        .send({ ticketTypeId, quantity }),
    change: (values: Partial<TicketInventoryOrmEntity>) =>
      inventories.update({ ticketTypeId }, values),
    inventory: () => inventories.findOneBy({ ticketTypeId }),
    bookings: () => database.getRepository(BookingOrmEntity).find(),
    cancellations: () =>
      database
        .getRepository(OutboxMessage)
        .findBy({ topic: 'ticket-cancelled' }),
  };
}

export const statuses = (responses: { status: number }[]) =>
  responses.map(({ status }) => status).sort((a, b) => a - b);
