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

export class BookingNotFound extends Error {
  constructor() {
    super('Booking not found');
  }
}

export class BookingAlreadyCancelled extends Error {
  constructor() {
    super('The booking is already cancelled');
  }
}

export class TooLateToCancel extends Error {
  constructor() {
    super('Cancelling is possible up to 24 hours before the event');
  }
}

export class TicketsUnavailable extends Error {
  constructor() {
    super('The tickets are not available');
  }
}
