export interface TicketTypeData {
  id: string;
  name: string;
  price: string;
  quantity: number;
}

export interface EventUpdatedData {
  eventId: string;
  title: string;
  startsAt: string;
  ticketTypes: TicketTypeData[];
  version: number;
}

export interface EventCreatedData extends EventUpdatedData {
  organizerId: string;
}
