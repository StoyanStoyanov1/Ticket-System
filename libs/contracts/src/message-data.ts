import type { EventCreatedData, EventUpdatedData } from './event-messages.js';
import type { TOPICS } from './topics.js';
import type { UserData } from './user-messages.js';

export interface MessageData {
  [TOPICS.eventCreated]: EventCreatedData;
  [TOPICS.eventUpdated]: EventUpdatedData;
  [TOPICS.userRegistered]: UserData;
  [TOPICS.userUpdated]: UserData;
}
