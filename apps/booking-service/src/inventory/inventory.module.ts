import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { ChangeTotal } from './application/change-total.js';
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
    JwtAuthModule,
  ],
  controllers: [InventoryController],
  providers: [
    {
      provide: TicketInventoryRepository,
      useClass: TypeOrmTicketInventoryRepository,
    },
    SyncInventory,
    GetAvailability,
    ChangeTotal,
    EventSnapshotConsumer,
  ],
  exports: [TicketInventoryRepository],
})
export class InventoryModule {}
