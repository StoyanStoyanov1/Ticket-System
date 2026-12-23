import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CountriesService } from './countries.service.js';

@Controller('countries')
export class CountriesController {
  constructor(private readonly countries: CountriesService) {}

  @Get()
  findAll() {
    return this.countries.findAll();
  }

  @Get(':id/cities')
  findCities(@Param('id', ParseUUIDPipe) id: string) {
    return this.countries.findCities(id);
  }
}
