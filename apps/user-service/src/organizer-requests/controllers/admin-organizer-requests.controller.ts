import {
  Body,
  Controller,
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
import { Role } from '../../users/entities/user.entity.js';
import { AdminOrganizerRequestsService } from '../services/admin-organizer-requests.service.js';
import { ListOrganizerRequestsDto } from '../dto/list-organizer-requests.dto.js';
import { RejectOrganizerRequestDto } from '../dto/reject-organizer-request.dto.js';

@Controller('admin/organizer-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles([Role.ADMIN])
export class AdminOrganizerRequestsController {
  constructor(private readonly requests: AdminOrganizerRequestsService) {}

  @Get()
  list(@Query() query: ListOrganizerRequestsDto) {
    return this.requests.list(query);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.requests.approve(id, admin.id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
    @Body() dto: RejectOrganizerRequestDto,
  ) {
    return this.requests.reject(id, admin.id, dto.reason);
  }
}
