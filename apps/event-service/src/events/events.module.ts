import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { EventsController } from './controllers/events.controller.js';
import { Event } from './entities/event.entity.js';
import { TicketType } from './entities/ticket-type.entity.js';
import { EventsService } from './services/events.service.js';
import { AdminEventsController } from './controllers/admin-events.controller.js';
import { AdminEventsService } from './services/admin-events.service.js';
import { EventChangeRequest } from './entities/event-change-request.entity.js';
import { EventEditsService } from './services/event-edits.service.js';
import { AdminChangeRequestsController } from './controllers/admin-change-requests.controller.js';
import { AdminChangeRequestsService } from './services/admin-change-requests.service.js';
import { PublicEventsService } from './services/public-events.service.js';
import { OrganizerEventsController } from './controllers/organizer-events.controller.js';
import { OrganizerEventsService } from './services/organizer-events.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Event, TicketType, EventChangeRequest]),
    JwtAuthModule,
  ],
  controllers: [
    EventsController,
    AdminEventsController,
    AdminChangeRequestsController,
    OrganizerEventsController,
  ],
  providers: [
    EventsService,
    EventEditsService,
    PublicEventsService,
    OrganizerEventsService,
    AdminEventsService,
    AdminChangeRequestsService,
  ],
})
export class EventsModule {}
