import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Category } from '../../../src/categories/entities/category.entity.js';
import { ensureValidDetails } from '../../../src/events/services/event-rules.js';
import { City } from '../../../src/locations/entities/city.entity.js';

describe('ensureValidDetails', () => {
  const existsBy = vi.fn();
  const manager = { existsBy } as unknown as EntityManager;
  const details = {
    title: 't',
    description: 'd',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    categoryId: 'category-1',
    address: { cityId: 'city-1', street: 's', venueName: 'v' },
  };
  const database = (city: boolean, category: boolean, children: boolean) =>
    existsBy.mockImplementation(async (entity, where) => {
      if (entity === City) {
        return city;
      }
      return entity === Category && 'parentId' in where ? children : category;
    });

  beforeEach(() => {
    vi.clearAllMocks();
    database(true, true, false);
  });

  it('accepts valid details', async () => {
    await expect(ensureValidDetails(manager, details)).resolves.toBeUndefined();
  });

  it('rejects a date in the past', async () => {
    const past = { ...details, startsAt: '2020-01-01T00:00:00Z' };

    await expect(ensureValidDetails(manager, past)).rejects.toThrow(
      BadRequestException,
    );
  });

  it.each([
    ['city', false, true, false, NotFoundException],
    ['category', true, false, false, NotFoundException],
    ['subcategory', true, true, true, BadRequestException],
  ])('checks the %s', async (_, city, category, children, error) => {
    database(city, category, children);

    await expect(ensureValidDetails(manager, details)).rejects.toThrow(error);
  });
});
