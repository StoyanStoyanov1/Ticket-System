import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '@app/auth';
import { isUniqueViolation } from '../../common/is-unique-violation.js';
import { CreateCityDto } from '../dto/create-city.dto.js';
import { City, CityStatus } from '../entities/city.entity.js';
import { Country } from '../entities/country.entity.js';

@Injectable()
export class CitiesService {
  constructor(
    @InjectRepository(City) private readonly cities: Repository<City>,
    @InjectRepository(Country) private readonly countries: Repository<Country>,
  ) {}

  async create({ countryId, name }: CreateCityDto, user: AuthUser) {
    await this.ensureCountryExists(countryId);
    const status =
      user.role === 'ADMIN' ? CityStatus.APPROVED : CityStatus.PENDING;
    const newCity = this.cities.create({
      countryId,
      name,
      status,
      createdBy: user.id,
    });
    const city = await this.save(newCity);
    return { id: city.id, countryId, name: city.name, status };
  }

  async ensureCountryExists(countryId: string) {
    if (!(await this.countries.existsBy({ id: countryId }))) {
      throw new NotFoundException('Country not found');
    }
  }

  async save(city: City) {
    try {
      return await this.cities.save(city);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This city already exists in the country');
      }
      throw error;
    }
  }
}
