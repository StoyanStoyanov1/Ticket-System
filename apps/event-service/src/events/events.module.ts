import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { EventsController } from './controllers/events.controller.js';
import { Event } from './entities/event.entity.js';
import { TicketType } from './entities/ticket-type.entity.js';
import { EventsService } from './services/events.service.js';
import { AdminEventsController } from './controllers/admin-events.controller.js';
import { AdminEventsService } from './services/admin-events.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Event, TicketType]), JwtAuthModule],
  controllers: [EventsController, AdminEventsController],
  providers: [EventsService, AdminEventsService],
})
export class EventsModule {}
