import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { OutboxModule } from '@app/messaging';
import { BookingsController } from './api/bookings.controller.js';
import { CloseEvent } from './application/close-event.js';
import { EventDeletedConsumer } from './infrastructure/event-deleted.consumer.js';
import { CancelBooking } from './application/cancel-booking.js';
import { GetBookings } from './application/get-bookings.js';
import { BookTickets } from './application/book-tickets.js';
import { BookingRepository } from './domain/booking.repository.js';
import { BookingOrmEntity } from './infrastructure/booking.orm-entity.js';
import { TypeOrmBookingRepository } from './infrastructure/typeorm-booking.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([BookingOrmEntity]),
    JwtAuthModule,
    OutboxModule,
  ],
  controllers: [BookingsController],
  providers: [
    { provide: BookingRepository, useClass: TypeOrmBookingRepository },
    BookTickets,
    GetBookings,
    CancelBooking,
    CloseEvent,
    EventDeletedConsumer,
  ],
})
export class BookingsModule {}
