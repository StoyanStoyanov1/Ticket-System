import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Category } from '../../categories/entities/category.entity.js';
import { Address } from '../../locations/entities/address.entity.js';
import { City } from '../../locations/entities/city.entity.js';
import { CreateEventDto } from '../dto/create-event.dto.js';
import { Event } from '../entities/event.entity.js';

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
  ) {}

  async create(dto: CreateEventDto, organizerId: string) {
    const startsAt = new Date(dto.startsAt);
    if (startsAt <= new Date()) {
      throw new BadRequestException('startsAt must be in the future');
    }
    return this.events.manager.transaction(async (manager) => {
      await this.ensureCityExists(manager, dto.address.cityId);
      await this.ensureCategoryIsSelectable(manager, dto.categoryId);
      const address = await manager.save(manager.create(Address, dto.address));
      const event = await manager.save(
        manager.create(Event, {
          organizerId,
          categoryId: dto.categoryId,
          addressId: address.id,
          title: dto.title,
          description: dto.description,
          startsAt,
          ticketTypes: dto.ticketTypes.map(({ name, price, quantity }) => ({
            name,
            price: price.toFixed(2),
            initialQuantity: quantity,
          })),
        }),
      );
      return manager.findOneOrFail(Event, {
        where: { id: event.id },
        relations: { address: true, ticketTypes: true },
      });
    });
  }

  private async ensureCityExists(manager: EntityManager, id: string) {
    if (!(await manager.existsBy(City, { id }))) {
      throw new NotFoundException('City not found');
    }
  }

  private async ensureCategoryIsSelectable(manager: EntityManager, id: string) {
    if (!(await manager.existsBy(Category, { id }))) {
      throw new NotFoundException('Category not found');
    }
    if (await manager.existsBy(Category, { parentId: id })) {
      throw new BadRequestException('Choose a subcategory of this category');
    }
  }
}
