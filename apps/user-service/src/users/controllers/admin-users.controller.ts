import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import { AdminUsersService } from '../services/admin-users.service.js';
import { Role } from '../entities/user.entity.js';

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles([Role.ADMIN])
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Delete(':id/organizer-role')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeOrganizerRole(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.removeOrganizerRole(id);
  }
}
