import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  CurrentUser,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  Roles,
  RolesGuard,
} from '@app/auth';
import type { AuthUser } from '@app/auth';
import { CreateEventDto } from '../dto/create-event.dto.js';
import { RemoveEventDto } from '../dto/remove-event.dto.js';
import { EventRemovalService } from '../services/event-removal.service.js';
import { UpdateEventDto } from '../dto/update-event.dto.js';
import { EventEditsService } from '../services/event-edits.service.js';
import { ListPublicEventsDto } from '../dto/list-public-events.dto.js';
import { PublicEventsService } from '../services/public-events.service.js';
import { EventsService } from '../services/events.service.js';

@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly edits: EventEditsService,
    private readonly publicEvents: PublicEventsService,
    private readonly removal: EventRemovalService,
  ) {}

  @Get()
  list(@Query() query: ListPublicEventsDto) {
    return this.publicEvents.list(query);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.publicEvents.findOne(id, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ORGANIZER'])
  create(@Body() dto: CreateEventDto, @CurrentUser() user: AuthUser) {
    return this.events.create(dto, user.id);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ORGANIZER'])
  async edit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEventDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { applied, result } = await this.edits.edit(id, dto, user.id);
    response.status(applied ? HttpStatus.OK : HttpStatus.ACCEPTED);
    return result;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(['ORGANIZER'])
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RemoveEventDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.removal.cancel(id, user.id, dto.reason);
  }
}
