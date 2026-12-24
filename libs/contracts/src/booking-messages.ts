export interface TicketBookedData {
  bookingId: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  startsAt: string;
  ticketName: string;
  quantity: number;
  unitPrice: string;
}

export interface TicketCancelledData extends TicketBookedData {
  reason: string;
}
