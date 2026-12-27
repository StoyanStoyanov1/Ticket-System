import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import {
  AddOutboxCorrelationId1798200000000,
  CreateOutboxMessages1798070000000,
  OutboxRelayModule,
} from '@app/messaging';
import { CategoriesModule } from './categories/categories.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { EventsModule } from './events/events.module.js';
import { CreateCategoriesAndLocations1798035000000 } from './migrations/1798035000000-create-categories-and-locations.js';
import { CreateEvents1798042000000 } from './migrations/1798042000000-create-events.js';
import { AddEventReviewQueueIndex1798049000000 } from './migrations/1798049000000-add-event-review-queue-index.js';
import { CreateEventChangeRequests1798056000000 } from './migrations/1798056000000-create-event-change-requests.js';
import { AddPublicEventsIndex1798063000000 } from './migrations/1798063000000-add-public-events-index.js';

@Module({
  imports: [
    DatabaseModule.forService('EVENT_DB_URL', [
      CreateCategoriesAndLocations1798035000000,
      CreateEvents1798042000000,
      AddEventReviewQueueIndex1798049000000,
      CreateEventChangeRequests1798056000000,
      AddPublicEventsIndex1798063000000,
      CreateOutboxMessages1798070000000,
      AddOutboxCorrelationId1798200000000,
    ]),
    CategoriesModule,
    LocationsModule,
    EventsModule,
    OutboxRelayModule,
  ],
})
export class EventServiceModule {}
