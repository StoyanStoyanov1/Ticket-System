import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { Address } from './entities/address.entity.js';
import { AdminCountriesController } from './controllers/admin-countries.controller.js';
import { City } from './entities/city.entity.js';
import { CountriesController } from './controllers/countries.controller.js';
import { CountriesService } from './services/countries.service.js';
import { Country } from './entities/country.entity.js';
import { AdminCitiesController } from './controllers/admin-cities.controller.js';
import { CitiesController } from './controllers/cities.controller.js';
import { AdminCitiesService } from './services/admin-cities.service.js';
import { CitiesService } from './services/cities.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Country, City, Address]), JwtAuthModule],
  controllers: [
    CountriesController,
    AdminCountriesController,
    CitiesController,
    AdminCitiesController,
  ],
  providers: [CountriesService, CitiesService, AdminCitiesService],
})
export class LocationsModule {}
