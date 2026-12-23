import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { Address } from './entities/address.entity.js';
import { AdminCountriesController } from './controllers/admin-countries.controller.js';
import { City } from './entities/city.entity.js';
import { CountriesController } from './controllers/countries.controller.js';
import { CountriesService } from './services/countries.service.js';
import { Country } from './entities/country.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Country, City, Address]), JwtAuthModule],
  controllers: [CountriesController, AdminCountriesController],
  providers: [CountriesService],
})
export class LocationsModule {}
