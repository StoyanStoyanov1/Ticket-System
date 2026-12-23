import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { EventsController } from './controllers/events.controller.js';
import { Event } from './entities/event.entity.js';
import { TicketType } from './entities/ticket-type.entity.js';
import { EventsService } from './services/events.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Event, TicketType]), JwtAuthModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
