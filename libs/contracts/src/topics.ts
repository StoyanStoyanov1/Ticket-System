export const TOPICS = {
  eventCreated: 'event-created',
  eventUpdated: 'event-updated',
  eventDeleted: 'event-deleted',
  eventReviewed: 'event-reviewed',
  ticketBooked: 'ticket-booked',
  ticketCancelled: 'ticket-cancelled',
  userRegistered: 'user-registered',
  userUpdated: 'user-updated',
  organizerRequestReviewed: 'organizer-request-reviewed',
} as const;

export type Topic = (typeof TOPICS)[keyof typeof TOPICS];
