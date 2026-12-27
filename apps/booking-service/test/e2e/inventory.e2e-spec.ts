import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EventUpdatedData } from '@app/contracts';
import { SyncInventory } from '../../src/inventory/application/sync-inventory.js';
import { TicketInventoryOrmEntity } from '../../src/inventory/infrastructure/ticket-inventory.orm-entity.js';
import { api, createTestApp } from './test-app.js';

describe('Inventory (e2e)', () => {
  let app: INestApplication;
  let database: DataSource;
  let sync: SyncInventory;

  beforeAll(async () => {
    app = await createTestApp();
    database = app.get<DataSource>(getDataSourceToken());
    sync = app.get(SyncInventory);
  });

  afterAll(async () => {
    await app.close();
  });

  const rows = () => database.getRepository(TicketInventoryOrmEntity);

  const newEvent = () => {
    const vip = { id: randomUUID(), name: 'VIP', price: '80.00' };
    const normal = { id: randomUUID(), name: 'Normal', price: '30.00' };
    const created: EventUpdatedData = {
      eventId: randomUUID(),
      organizerId: randomUUID(),
      title: 'Concert',
      startsAt: '2027-07-10T20:00:00.000Z',
      version: 2,
      ticketTypes: [
        { ...vip, quantity: 100 },
        { ...normal, quantity: 500 },
      ],
    };
    const updated: EventUpdatedData = {
      ...created,
      title: 'Festival',
      version: 3,
      ticketTypes: [
        { ...vip, price: '90.00', quantity: 100 },
        { id: randomUUID(), name: 'Student', price: '10.00', quantity: 50 },
      ],
    };
    return { vip, normal, created, updated };
  };

  const stored = async (eventId: string) => {
    const found = await rows().find({
      where: { eventId },
      order: { price: 'ASC' },
    });
    return found.map(
      ({
        eventTitle,
        name,
        price,
        available,
        total,
        status,
        eventVersion,
      }) => ({
        eventTitle,
        name,
        price,
        available,
        total,
        status,
        eventVersion,
      }),
    );
  };

  const availability = (eventId: string) =>
    api(app).get(`/inventory/events/${eventId}`);

  const afterUpdate = [
    {
      eventTitle: 'Festival',
      name: 'Student',
      price: '10.00',
      available: 50,
      total: 50,
      status: 'OPEN',
      eventVersion: 3,
    },
    {
      eventTitle: 'Festival',
      name: 'Normal',
      price: '30.00',
      available: 500,
      total: 500,
      status: 'CLOSED',
      eventVersion: 3,
    },
    {
      eventTitle: 'Festival',
      name: 'VIP',
      price: '90.00',
      available: 70,
      total: 100,
      status: 'OPEN',
      eventVersion: 3,
    },
  ];

  it('opens the inventory of a new event', async () => {
    const { created } = newEvent();

    await sync.execute(created);

    expect(await stored(created.eventId)).toMatchObject([
      { name: 'Normal', total: 500, available: 500, status: 'OPEN' },
      { name: 'VIP', total: 100, available: 100, status: 'OPEN' },
    ]);
  });

  it('applies an update without touching the free tickets', async () => {
    const { vip, created, updated } = newEvent();
    await sync.execute(created);
    await rows().update({ ticketTypeId: vip.id }, { available: 70 });

    await sync.execute(updated);

    expect(await stored(created.eventId)).toEqual(afterUpdate);
  });

  it('ignores repeated and older messages', async () => {
    const { vip, created, updated } = newEvent();
    await sync.execute(created);
    await rows().update({ ticketTypeId: vip.id }, { available: 70 });
    await Promise.all([sync.execute(updated), sync.execute(updated)]);

    await sync.execute(created);

    expect(await stored(created.eventId)).toEqual(afterUpdate);
  });

  it('copes with an update that arrives before the creation', async () => {
    const { created, updated } = newEvent();

    await sync.execute(updated);
    await sync.execute(created);

    expect(await stored(created.eventId)).toMatchObject([
      { name: 'Student', eventVersion: 3 },
      { name: 'VIP', price: '90.00', eventVersion: 3 },
    ]);
  });

  it('returns the free tickets of the open types', async () => {
    const { vip, created, updated } = newEvent();
    await sync.execute(created);
    await sync.execute(updated);

    const response = await availability(created.eventId).expect(200);

    expect(response.body).toEqual({
      eventId: created.eventId,
      title: 'Festival',
      startsAt: created.startsAt,
      ticketTypes: [
        {
          id: updated.ticketTypes[1].id,
          name: 'Student',
          price: '10.00',
          available: 50,
        },
        { id: vip.id, name: 'VIP', price: '90.00', available: 100 },
      ],
    });
  });

  it('returns 404 for an unknown event', async () => {
    await availability(randomUUID()).expect(404);
  });

  it('returns 400 for an invalid event id', async () => {
    await availability('abc').expect(400);
  });
});
