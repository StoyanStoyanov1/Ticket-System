import {
  Body,
  ConflictException,
  Controller,
  NotFoundException,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { BookTickets } from '../application/book-tickets.js';
import {
  TicketsUnavailable,
  TicketTypeNotFound,
} from '../domain/booking.errors.js';
import { CreateBookingDto } from './create-booking.dto.js';
import { IdempotencyKey } from './idempotency-key.decorator.js';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookTickets: BookTickets) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @IdempotencyKey(ParseUUIDPipe) idempotencyKey: string,
    @Body() { ticketTypeId, quantity }: CreateBookingDto,
  ) {
    try {
      return await this.bookTickets.execute({
        userId: user.id,
        ticketTypeId,
        quantity,
        idempotencyKey,
      });
    } catch (error) {
      if (error instanceof TicketTypeNotFound) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof TicketsUnavailable) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }
}
