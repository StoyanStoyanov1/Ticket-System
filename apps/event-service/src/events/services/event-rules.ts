import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Category } from '../../categories/entities/category.entity.js';
import { City } from '../../locations/entities/city.entity.js';
import { EventDetailsDto } from '../dto/event-details.dto.js';

export async function ensureValidDetails(
  manager: EntityManager,
  { startsAt, categoryId, address }: EventDetailsDto,
) {
  if (new Date(startsAt) <= new Date()) {
    throw new BadRequestException('startsAt must be in the future');
  }
  if (!(await manager.existsBy(City, { id: address.cityId }))) {
    throw new NotFoundException('City not found');
  }
  if (!(await manager.existsBy(Category, { id: categoryId }))) {
    throw new NotFoundException('Category not found');
  }
  if (await manager.existsBy(Category, { parentId: categoryId })) {
    throw new BadRequestException('Choose a subcategory of this category');
  }
}
