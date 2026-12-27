import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import { CreateCityDto } from '../dto/create-city.dto.js';
import { ListCitiesDto } from '../dto/list-cities.dto.js';
import { ReplaceCityDto } from '../dto/replace-city.dto.js';
import { AdminCitiesService } from '../services/admin-cities.service.js';

@Controller('admin/cities')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminCitiesController {
  constructor(private readonly cities: AdminCitiesService) {}

  @Get()
  list(@Query() query: ListCitiesDto) {
    return this.cities.list(query.status);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.cities.approve(id);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateCityDto) {
    return this.cities.update(id, dto);
  }

  @Post(':id/replace')
  @HttpCode(HttpStatus.NO_CONTENT)
  replace(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReplaceCityDto) {
    return this.cities.replace(id, dto.targetCityId);
  }
}
