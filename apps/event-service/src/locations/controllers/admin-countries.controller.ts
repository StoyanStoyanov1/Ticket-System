import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '@app/auth';
import { CountriesService } from '../services/countries.service.js';
import { CreateCountryDto } from '../dto/create-country.dto.js';

@Controller('admin/countries')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminCountriesController {
  constructor(private readonly countries: CountriesService) {}

  @Post()
  create(@Body() dto: CreateCountryDto) {
    return this.countries.create(dto.name);
  }
}
