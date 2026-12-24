import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SyncInventory } from './application/sync-inventory.js';
import { EventSnapshotConsumer } from './infrastructure/event-snapshot.consumer.js';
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
    SyncInventory,
    EventSnapshotConsumer,
  ],
  exports: [TicketInventoryRepository],
})
export class InventoryModule {}
