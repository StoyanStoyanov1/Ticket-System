import {
  Body,
  ConflictException,
  Controller,
  NotFoundException,
  HttpStatus,
  ParseUUIDPipe,
  Post,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, JwtAuthGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { BookTickets } from '../application/book-tickets.js';
import {
  IdempotencyKeyReused,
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
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const { booking, created } = await this.bookTickets.execute({
        userId: user.id,
        ticketTypeId,
        quantity,
        idempotencyKey,
      });
      if (!created) {
        response.status(HttpStatus.OK);
      }
      return booking;
    } catch (error) {
      if (error instanceof IdempotencyKeyReused) {
        throw new UnprocessableEntityException(error.message);
      }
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
