export interface TicketTypeData {
  id: string;
  name: string;
  price: string;
  quantity: number;
}

export interface EventUpdatedData {
  eventId: string;
  organizerId: string;
  title: string;
  startsAt: string;
  ticketTypes: TicketTypeData[];
  version: number;
}

export interface EventCreatedData extends EventUpdatedData {
  categoryIds: string[];
}

export type ReviewDecision = 'APPROVED' | 'REJECTED';

export interface EventReviewedData {
  eventId: string;
  organizerId: string;
  title: string;
  decision: ReviewDecision;
  reason: string | null;
}

export interface EventDeletedData {
  eventId: string;
  organizerId: string;
  title: string;
  startsAt: string;
  reason: string;
  removedBy: 'ORGANIZER' | 'ADMIN';
}
