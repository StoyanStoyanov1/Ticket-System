import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { PreferencesService } from './preferences.service.js';
import { ReplacePreferencesDto } from './replace-preferences.dto.js';

@Controller('preferences')
@UseGuards(JwtAuthGuard)
export class PreferencesController {
  constructor(private readonly preferences: PreferencesService) {}

  @Get(':userId')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    const owner = userId.toLowerCase();
    if (owner !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException();
    }
    return { userId: owner, ...(await this.preferences.list(owner)) };
  }

  @Put(':userId')
  async replace(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() { categoryIds }: ReplacePreferencesDto,
  ) {
    const owner = userId.toLowerCase();
    if (owner !== user.id) {
      throw new ForbiddenException();
    }
    await this.preferences.replace(owner, categoryIds);
    return { userId: owner, ...(await this.preferences.list(owner)) };
  }
}
