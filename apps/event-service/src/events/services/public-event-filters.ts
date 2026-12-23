import { BadRequestException } from '@nestjs/common';
import type { SelectQueryBuilder } from 'typeorm';
import type { ListPublicEventsDto } from '../dto/list-public-events.dto.js';
import type { Event } from '../entities/event.entity.js';
import { TicketType } from '../entities/ticket-type.entity.js';

export function applyPublicEventFilters(
  query: SelectQueryBuilder<Event>,
  filters: ListPublicEventsDto,
) {
  const { categoryId, countryId, cityId, from, to } = filters;
  if (from && to && new Date(from) > new Date(to)) {
    throw new BadRequestException('from must not be after to');
  }
  if (categoryId) {
    query.andWhere(
      '(event.categoryId = :categoryId OR category.parentId = :categoryId)',
      { categoryId },
    );
  }
  if (countryId) {
    query.andWhere('city.countryId = :countryId', { countryId });
  }
  if (cityId) {
    query.andWhere('address.cityId = :cityId', { cityId });
  }
  if (from) {
    query.andWhere('event.startsAt >= :from', { from: new Date(from) });
  }
  if (to) {
    query.andWhere('event.startsAt <= :to', { to: new Date(to) });
  }
  applyPriceRange(query, filters);
}

function applyPriceRange(
  query: SelectQueryBuilder<Event>,
  { minPrice, maxPrice }: ListPublicEventsDto,
) {
  if (minPrice === undefined && maxPrice === undefined) {
    return;
  }
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new BadRequestException('minPrice must not be greater than maxPrice');
  }
  const matching = query
    .subQuery()
    .select('1')
    .from(TicketType, 'matching')
    .where('matching.eventId = event.id');
  if (minPrice !== undefined) {
    matching.andWhere('matching.price >= :minPrice');
  }
  if (maxPrice !== undefined) {
    matching.andWhere('matching.price <= :maxPrice');
  }
  query.andWhere(`EXISTS ${matching.getQuery()}`, { minPrice, maxPrice });
}
