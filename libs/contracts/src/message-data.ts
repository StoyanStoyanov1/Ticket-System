import type {
  TicketBookedData,
  TicketCancelledData,
} from './booking-messages.js';
import type {
  EventCreatedData,
  EventDeletedData,
  EventReviewedData,
  EventUpdatedData,
} from './event-messages.js';
import type { TOPICS } from './topics.js';
import type {
  OrganizerRequestReviewedData,
  UserData,
} from './user-messages.js';

export interface MessageData {
  [TOPICS.eventCreated]: EventCreatedData;
  [TOPICS.eventUpdated]: EventUpdatedData;
  [TOPICS.eventDeleted]: EventDeletedData;
  [TOPICS.eventReviewed]: EventReviewedData;
  [TOPICS.ticketBooked]: TicketBookedData;
  [TOPICS.ticketCancelled]: TicketCancelledData;
  [TOPICS.userRegistered]: UserData;
  [TOPICS.userUpdated]: UserData;
  [TOPICS.organizerRequestReviewed]: OrganizerRequestReviewedData;
}
