import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { Address } from './address.entity.js';
import { AdminCountriesController } from './admin-countries.controller.js';
import { City } from './city.entity.js';
import { CountriesController } from './countries.controller.js';
import { CountriesService } from './countries.service.js';
import { Country } from './country.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Country, City, Address]), JwtAuthModule],
  controllers: [CountriesController, AdminCountriesController],
  providers: [CountriesService],
})
export class LocationsModule {}
