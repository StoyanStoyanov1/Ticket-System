import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Not, Repository } from 'typeorm';
import {
  InventoryStatus,
  TicketInventory,
} from '../domain/ticket-inventory.js';
import { TicketInventoryRepository } from '../domain/ticket-inventory.repository.js';
import { ClosedEventOrmEntity } from './closed-event.orm-entity.js';
import { TicketInventoryOrmEntity } from './ticket-inventory.orm-entity.js';

@Injectable()
export class TypeOrmTicketInventoryRepository extends TicketInventoryRepository {
  constructor(
    @InjectRepository(TicketInventoryOrmEntity)
    private readonly rows: Repository<TicketInventoryOrmEntity>,
  ) {
    super();
  }

  async findByEvent(eventId: string) {
    const found = await this.rows.find({
      where: { eventId },
      order: { price: 'ASC', ticketTypeId: 'ASC' },
    });
    return found.map((row) => TicketInventory.restore(row));
  }

  async applySnapshot(
    eventId: string,
    version: number,
    inventories: TicketInventory[],
  ) {
    const states = inventories.map((inventory) => inventory.toState());
    await this.rows.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        eventId,
      ]);
      const rows = manager.getRepository(TicketInventoryOrmEntity);
      const applied = await rows.existsBy({
        eventId,
        eventVersion: MoreThanOrEqual(version),
      });
      const closed = await manager.existsBy(ClosedEventOrmEntity, { eventId });
      if (applied || closed) {
        return;
      }
      await rows
        .createQueryBuilder()
        .insert()
        .values(states)
        .orIgnore()
        .execute();
      for (const state of states) {
        const { ticketTypeId, eventTitle, name, price, startsAt } = state;
        await rows.update(
          { ticketTypeId },
          { eventTitle, name, price, startsAt, eventVersion: version },
        );
      }
      await rows.update(
        {
          eventId,
          ticketTypeId: Not(In(states.map((state) => state.ticketTypeId))),
        },
        {
          eventTitle: states[0].eventTitle,
          startsAt: states[0].startsAt,
          status: InventoryStatus.CLOSED,
          eventVersion: version,
        },
      );
    });
  }
}
