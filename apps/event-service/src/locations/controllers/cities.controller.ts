import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import type { AuthUser } from '@app/auth';
import { CreateCityDto } from '../dto/create-city.dto.js';
import { CitiesService } from '../services/cities.service.js';

@Controller('cities')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ORGANIZER', 'ADMIN'])
export class CitiesController {
  constructor(private readonly cities: CitiesService) {}

  @Post()
  create(@Body() dto: CreateCityDto, @CurrentUser() user: AuthUser) {
    return this.cities.create(dto, user);
  }
}
