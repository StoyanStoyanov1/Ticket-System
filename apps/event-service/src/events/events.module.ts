import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Event } from './entities/event.entity.js';
import { TicketType } from './entities/ticket-type.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Event, TicketType])],
})
export class EventsModule {}
