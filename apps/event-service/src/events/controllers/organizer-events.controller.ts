import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { CursorPageDto } from '../dto/cursor-page.dto.js';
import { OrganizerEventsService } from '../services/organizer-events.service.js';

@Controller('organizer/events')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ORGANIZER'])
export class OrganizerEventsController {
  constructor(private readonly events: OrganizerEventsService) {}

  @Get()
  list(@Query() query: CursorPageDto, @CurrentUser() user: AuthUser) {
    return this.events.list(query, user.id);
  }
}
