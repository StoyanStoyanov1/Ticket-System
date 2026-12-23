import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { CreateOrganizerRequestDto } from '../dto/create-organizer-request.dto.js';
import { OrganizerRequestsService } from '../services/organizer-requests.service.js';

@Controller('organizer-requests')
@UseGuards(JwtAuthGuard)
export class OrganizerRequestsController {
  constructor(private readonly requests: OrganizerRequestsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrganizerRequestDto,
  ) {
    return this.requests.create(user.id, dto);
  }

  @Get('me')
  findOwn(@CurrentUser() user: AuthUser) {
    return this.requests.findOwn(user.id);
  }
}
