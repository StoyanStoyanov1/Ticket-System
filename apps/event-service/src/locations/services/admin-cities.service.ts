import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CreateCityDto } from '../dto/create-city.dto.js';
import { Address } from '../entities/address.entity.js';
import { City, CityStatus } from '../entities/city.entity.js';
import { CitiesService } from './cities.service.js';

@Injectable()
export class AdminCitiesService {
  constructor(
    @InjectRepository(City) private readonly cities: Repository<City>,
    private readonly citiesService: CitiesService,
  ) {}

  list(status?: CityStatus) {
    return this.cities.find({
      where: status ? { status } : {},
      order: { name: 'ASC' },
    });
  }

  async approve(id: string) {
    const { affected } = await this.cities.update(
      { id, status: CityStatus.PENDING },
      { status: CityStatus.APPROVED },
    );
    const city = await this.findCity(this.cities.manager, id);
    if (!affected) {
      throw new ConflictException('City is already approved');
    }
    return city;
  }

  async update(id: string, { countryId, name }: CreateCityDto) {
    const city = await this.findCity(this.cities.manager, id);
    await this.citiesService.ensureCountryExists(countryId);
    city.countryId = countryId;
    city.name = name;
    return this.citiesService.save(city);
  }

  async replace(id: string, targetCityId: string): Promise<void> {
    if (id === targetCityId) {
      throw new BadRequestException('A city cannot be replaced with itself');
    }
    await this.cities.manager.transaction(async (manager) => {
      const city = await this.findCity(manager, id);
      await this.findCity(manager, targetCityId);
      if (city.status === CityStatus.APPROVED) {
        throw new ConflictException('An approved city cannot be replaced');
      }
      await manager.update(Address, { cityId: id }, { cityId: targetCityId });
      await manager.delete(City, { id });
    });
  }

  private async findCity(manager: EntityManager, id: string) {
    const city = await manager.findOneBy(City, { id });
    if (!city) {
      throw new NotFoundException('City not found');
    }
    return city;
  }
}
