import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { decodeCursor } from '../common/cursor.js';
import { ListNotificationsDto } from './list-notifications.dto.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get(':userId')
  list(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() { cursor, limit }: ListNotificationsDto,
  ) {
    const owner = userId.toLowerCase();
    if (owner !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException();
    }
    const after = cursor ? decodeCursor(cursor) : undefined;
    return this.notifications.list(owner, limit, after);
  }
}
