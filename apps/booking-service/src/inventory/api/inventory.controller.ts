import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { GetAvailability } from '../application/get-availability.js';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly getAvailability: GetAvailability) {}

  @Get('events/:eventId')
  async findByEvent(@Param('eventId', ParseUUIDPipe) eventId: string) {
    const availability = await this.getAvailability.execute(eventId);
    if (!availability) {
      throw new NotFoundException('Event not found');
    }
    return availability;
  }
}
