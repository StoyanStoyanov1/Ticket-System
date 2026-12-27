export class InventoryNotFound extends Error {
  constructor() {
    super('Ticket type not found');
  }
}

export class NotEventOrganizer extends Error {
  constructor() {
    super('The event belongs to another organizer');
  }
}

export class TotalCannotChange extends Error {
  constructor() {
    super(
      'The total is below the sold tickets or the sales for this ticket type are over',
    );
  }
}
