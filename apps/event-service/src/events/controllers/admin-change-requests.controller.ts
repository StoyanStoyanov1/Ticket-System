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
import { ListChangeRequestsDto } from '../dto/list-change-requests.dto.js';
import { RejectEventDto } from '../dto/reject-event.dto.js';
import { AdminChangeRequestsService } from '../services/admin-change-requests.service.js';

@Controller('admin/change-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminChangeRequestsController {
  constructor(private readonly requests: AdminChangeRequestsService) {}

  @Get()
  list(@Query() query: ListChangeRequestsDto) {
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
    @Body() dto: RejectEventDto,
  ) {
    return this.requests.reject(id, admin.id, dto.reason);
  }
}
