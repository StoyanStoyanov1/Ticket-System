import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { TOPICS } from '@app/contracts';
import { OutboxService } from '@app/messaging';
import type { Cursor } from '../../common/cursor.js';
import { TicketInventoryOrmEntity } from '../../inventory/infrastructure/ticket-inventory.orm-entity.js';
import { Booking } from '../domain/booking.js';
import {
  TicketsUnavailable,
  TicketTypeNotFound,
} from '../domain/booking.errors.js';
import {
  BookingRepository,
  type BookingRequest,
} from '../domain/booking.repository.js';
import { BookingOrmEntity } from './booking.orm-entity.js';

interface ReservedTickets {
  eventId: string;
  eventTitle: string;
  ticketName: string;
  unitPrice: string;
  startsAt: Date;
}

@Injectable()
export class TypeOrmBookingRepository extends BookingRepository {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly outbox: OutboxService,
  ) {
    super();
  }

  findByKey(userId: string, idempotencyKey: string) {
    return this.database
      .getRepository(BookingOrmEntity)
      .findOneBy({ userId, idempotencyKey });
  }

  findById(id: string) {
    return this.database.getRepository(BookingOrmEntity).findOneBy({ id });
  }

  findByUser(userId: string, limit: number, after?: Cursor) {
    const query = this.database
      .getRepository(BookingOrmEntity)
      .createQueryBuilder('booking')
      .where('booking.userId = :userId', { userId })
      .orderBy('booking.createdAt', 'DESC')
      .addOrderBy('booking.id', 'DESC')
      .take(limit);
    if (after) {
      query.andWhere(
        '(booking.createdAt, booking.id) < (:createdAt, :id)',
        after,
      );
    }
    return query.getMany();
  }

  reserve(request: BookingRequest) {
    return this.database.transaction(async (manager) => {
      const tickets = await this.takeTickets(manager, request);
      const booking = Booking.confirm({
        ...request,
        eventId: tickets.eventId,
        unitPrice: tickets.unitPrice,
      });
      const stored = await manager
        .getRepository(BookingOrmEntity)
        .save(booking.toState());
      await this.outbox.add(manager, TOPICS.ticketBooked, stored.id, {
        bookingId: stored.id,
        userId: stored.userId,
        eventId: stored.eventId,
        eventTitle: tickets.eventTitle,
        startsAt: tickets.startsAt.toISOString(),
        ticketName: tickets.ticketName,
        quantity: stored.quantity,
        unitPrice: stored.unitPrice,
      });
      return stored;
    });
  }

  private async takeTickets(
    manager: EntityManager,
    { ticketTypeId, quantity }: BookingRequest,
  ) {
    const [rows] = await manager.query<[ReservedTickets[], number]>(
      `UPDATE ticket_inventory
       SET available = available - $2
       WHERE ticket_type_id = $1
         AND available >= $2
         AND status = 'OPEN'
         AND starts_at > now()
       RETURNING event_id AS "eventId", event_title AS "eventTitle",
         name AS "ticketName", price AS "unitPrice", starts_at AS "startsAt"`,
      [ticketTypeId, quantity],
    );
    if (rows.length) {
      return rows[0];
    }
    const known = await manager.existsBy(TicketInventoryOrmEntity, {
      ticketTypeId,
    });
    throw known ? new TicketsUnavailable() : new TicketTypeNotFound();
  }
}
