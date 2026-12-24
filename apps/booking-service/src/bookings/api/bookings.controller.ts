import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, JwtAuthGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { decodeCursor } from '../../common/cursor.js';
import { BookTickets } from '../application/book-tickets.js';
import { CancelBooking } from '../application/cancel-booking.js';
import { GetBookings } from '../application/get-bookings.js';
import {
  BookingAlreadyCancelled,
  BookingNotFound,
  IdempotencyKeyReused,
  TicketsUnavailable,
  TicketTypeNotFound,
  TooLateToCancel,
} from '../domain/booking.errors.js';
import { CreateBookingDto } from './create-booking.dto.js';
import { ListBookingsDto } from './list-bookings.dto.js';
import { IdempotencyKey } from './idempotency-key.decorator.js';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(
    private readonly bookTickets: BookTickets,
    private readonly getBookings: GetBookings,
    private readonly cancelBooking: CancelBooking,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() { userId, cursor, limit }: ListBookingsDto,
  ) {
    const owner = userId?.toLowerCase() ?? user.id;
    if (owner !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException();
    }
    const after = cursor ? decodeCursor(cursor) : undefined;
    return this.getBookings.list(owner, limit, after);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const booking = await this.getBookings.one(id, user.id);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    try {
      await this.cancelBooking.execute(id, user.id);
    } catch (error) {
      if (error instanceof BookingNotFound) {
        throw new NotFoundException(error.message);
      }
      if (
        error instanceof BookingAlreadyCancelled ||
        error instanceof TooLateToCancel
      ) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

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
