import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/is-unique-violation.js';
import { City } from '../entities/city.entity.js';
import { Country } from '../entities/country.entity.js';

@Injectable()
export class CountriesService {
  constructor(
    @InjectRepository(Country) private readonly countries: Repository<Country>,
    @InjectRepository(City) private readonly cities: Repository<City>,
  ) {}

  findAll() {
    return this.countries.find({ order: { name: 'ASC' } });
  }

  async findCities(countryId: string) {
    if (!(await this.countries.existsBy({ id: countryId }))) {
      throw new NotFoundException('Country not found');
    }
    return this.cities.find({
      where: { countryId },
      select: { id: true, countryId: true, name: true, status: true },
      order: { name: 'ASC' },
    });
  }

  async create(name: string) {
    const newCountry = this.countries.create({ name });
    try {
      return await this.countries.save(newCountry);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This country already exists');
      }
      throw error;
    }
  }
}
