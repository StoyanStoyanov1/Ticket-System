import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import {
  AddOutboxCorrelationId1798200000000,
  CreateOutboxMessages1798070000000,
  KafkaConsumerModule,
  OutboxRelayModule,
} from '@app/messaging';
import { BookingsModule } from './bookings/bookings.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { CreateTicketInventory1798077000000 } from './migrations/1798077000000-create-ticket-inventory.js';
import { CreateClosedEvents1798091000000 } from './migrations/1798091000000-create-closed-events.js';
import { AllowZeroTotal1798098000000 } from './migrations/1798098000000-allow-zero-total.js';
import { CreateBookings1798084000000 } from './migrations/1798084000000-create-bookings.js';

@Module({
  imports: [
    DatabaseModule.forService('BOOKING_DB_URL', [
      CreateOutboxMessages1798070000000,
      CreateTicketInventory1798077000000,
      CreateBookings1798084000000,
      CreateClosedEvents1798091000000,
      AllowZeroTotal1798098000000,
      AddOutboxCorrelationId1798200000000,
    ]),
    KafkaConsumerModule.forGroup('booking-service'),
    InventoryModule,
    BookingsModule,
    OutboxRelayModule,
  ],
})
export class BookingServiceModule {}
