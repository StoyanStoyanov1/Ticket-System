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
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { ListEventsDto } from '../dto/list-events.dto.js';
import { RejectEventDto } from '../dto/reject-event.dto.js';
import { RemoveEventDto } from '../dto/remove-event.dto.js';
import { EventRemovalService } from '../services/event-removal.service.js';
import { AdminEventsService } from '../services/admin-events.service.js';

@Controller('admin/events')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminEventsController {
  constructor(
    private readonly events: AdminEventsService,
    private readonly removal: EventRemovalService,
  ) {}

  @Get()
  list(@Query() query: ListEventsDto) {
    return this.events.list(query);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.events.approve(id, admin.id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
    @Body() dto: RejectEventDto,
  ) {
    return this.events.reject(id, admin.id, dto.reason);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  takeDown(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RemoveEventDto,
  ) {
    return this.removal.takeDown(id, dto.reason);
  }
}
