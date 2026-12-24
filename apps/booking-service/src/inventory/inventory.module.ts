import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryController } from './api/inventory.controller.js';
import { GetAvailability } from './application/get-availability.js';
import { SyncInventory } from './application/sync-inventory.js';
import { EventSnapshotConsumer } from './infrastructure/event-snapshot.consumer.js';
import { TicketInventoryRepository } from './domain/ticket-inventory.repository.js';
import { ClosedEventOrmEntity } from './infrastructure/closed-event.orm-entity.js';
import { TicketInventoryOrmEntity } from './infrastructure/ticket-inventory.orm-entity.js';
import { TypeOrmTicketInventoryRepository } from './infrastructure/typeorm-ticket-inventory.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TicketInventoryOrmEntity, ClosedEventOrmEntity]),
  ],
  controllers: [InventoryController],
  providers: [
    {
      provide: TicketInventoryRepository,
      useClass: TypeOrmTicketInventoryRepository,
    },
    SyncInventory,
    GetAvailability,
    EventSnapshotConsumer,
  ],
  exports: [TicketInventoryRepository],
})
export class InventoryModule {}
