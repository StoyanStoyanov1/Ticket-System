import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import { KafkaConsumerModule } from '@app/messaging';
import { InventoryModule } from './inventory/inventory.module.js';
import { CreateTicketInventory1798077000000 } from './migrations/1798077000000-create-ticket-inventory.js';

@Module({
  imports: [
    DatabaseModule.forService('BOOKING_DB_URL', [
      CreateTicketInventory1798077000000,
    ]),
    KafkaConsumerModule.forGroup('booking-service'),
    InventoryModule,
  ],
})
export class BookingServiceModule {}
