import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingOrmEntity } from './infrastructure/booking.orm-entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([BookingOrmEntity])],
})
export class BookingsModule {}
