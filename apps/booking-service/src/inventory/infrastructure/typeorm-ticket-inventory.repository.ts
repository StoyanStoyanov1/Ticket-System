import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TicketInventory } from '../domain/ticket-inventory.js';
import { TicketInventoryRepository } from '../domain/ticket-inventory.repository.js';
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

  async addMissing(inventories: TicketInventory[]) {
    if (!inventories.length) {
      return;
    }
    await this.rows
      .createQueryBuilder()
      .insert()
      .values(inventories.map((inventory) => inventory.toState()))
      .orIgnore()
      .execute();
  }
}
