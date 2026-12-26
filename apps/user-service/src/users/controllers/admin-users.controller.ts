import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { AdminUsersService } from '../services/admin-users.service.js';
import { Role } from '../entities/user.entity.js';

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles([Role.ADMIN])
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Post(':id/admin-role')
  @HttpCode(HttpStatus.NO_CONTENT)
  grantAdminRole(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.users.grantAdminRole(id, actor.id);
  }

  @Delete(':id/admin-role')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeAdminRole(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.users.revokeAdminRole(id, actor.id);
  }

  @Delete(':id/organizer-role')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeOrganizerRole(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.removeOrganizerRole(id);
  }
}
