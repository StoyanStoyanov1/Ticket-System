export class TicketTypeNotFound extends Error {
  constructor() {
    super('Ticket type not found');
  }
}

export class TicketsUnavailable extends Error {
  constructor() {
    super('The tickets are not available');
  }
}
