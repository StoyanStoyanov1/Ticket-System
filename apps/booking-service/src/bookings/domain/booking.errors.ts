export class TicketTypeNotFound extends Error {
  constructor() {
    super('Ticket type not found');
  }
}

export class IdempotencyKeyReused extends Error {
  constructor() {
    super('The Idempotency-Key was already used with different data');
  }
}

export class TicketsUnavailable extends Error {
  constructor() {
    super('The tickets are not available');
  }
}
