import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OpenInventory } from './application/open-inventory.js';
import { EventCreatedConsumer } from './infrastructure/event-created.consumer.js';
import { TicketInventoryRepository } from './domain/ticket-inventory.repository.js';
import { TicketInventoryOrmEntity } from './infrastructure/ticket-inventory.orm-entity.js';
import { TypeOrmTicketInventoryRepository } from './infrastructure/typeorm-ticket-inventory.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([TicketInventoryOrmEntity])],
  providers: [
    {
      provide: TicketInventoryRepository,
      useClass: TypeOrmTicketInventoryRepository,
    },
    OpenInventory,
    EventCreatedConsumer,
  ],
  exports: [TicketInventoryRepository],
})
export class InventoryModule {}
