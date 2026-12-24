import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { ChangeTotal } from '../application/change-total.js';
import { GetAvailability } from '../application/get-availability.js';
import {
  InventoryNotFound,
  NotEventOrganizer,
  TotalCannotChange,
} from '../domain/ticket-inventory.errors.js';
import { ChangeTotalDto } from './change-total.dto.js';

@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly getAvailability: GetAvailability,
    private readonly changeTotal: ChangeTotal,
  ) {}

  @Patch('ticket-types/:ticketTypeId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ORGANIZER'])
  async update(
    @CurrentUser() user: AuthUser,
    @Param('ticketTypeId', ParseUUIDPipe) ticketTypeId: string,
    @Body() { total }: ChangeTotalDto,
  ) {
    try {
      return await this.changeTotal.execute(ticketTypeId, user.id, total);
    } catch (error) {
      if (error instanceof InventoryNotFound) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof NotEventOrganizer) {
        throw new ForbiddenException(error.message);
      }
      if (error instanceof TotalCannotChange) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  @Get('events/:eventId')
  async findByEvent(@Param('eventId', ParseUUIDPipe) eventId: string) {
    const availability = await this.getAvailability.execute(eventId);
    if (!availability) {
      throw new NotFoundException('Event not found');
    }
    return availability;
  }
}
