import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  City,
  CityStatus,
} from '../../../src/locations/entities/city.entity.js';
import { Country } from '../../../src/locations/entities/country.entity.js';
import { CitiesService } from '../../../src/locations/services/cities.service.js';

describe('CitiesService', () => {
  const cities = { create: vi.fn((city) => city), save: vi.fn() };
  const countries = { existsBy: vi.fn() };
  const dto = { countryId: 'country-1', name: 'Sofia' };
  let service: CitiesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    countries.existsBy.mockResolvedValue(true);
    cities.save.mockImplementation(async (city) => ({ id: 'city-1', ...city }));
    const module = await Test.createTestingModule({
      providers: [
        CitiesService,
        { provide: getRepositoryToken(City), useValue: cities },
        { provide: getRepositoryToken(Country), useValue: countries },
      ],
    }).compile();
    service = module.get(CitiesService);
  });

  it.each([
    ['ADMIN', CityStatus.APPROVED],
    ['ORGANIZER', CityStatus.PENDING],
  ])('gives a city added by %s status %s', async (role, status) => {
    const city = await service.create(dto, { id: 'user-1', role });

    expect(city.status).toBe(status);
    expect(cities.save).toHaveBeenCalledWith(
      expect.objectContaining({ createdBy: 'user-1', status }),
    );
  });

  it('answers 404 for a missing country', async () => {
    countries.existsBy.mockResolvedValue(false);

    await expect(
      service.create(dto, { id: 'user-1', role: 'ADMIN' }),
    ).rejects.toThrow(NotFoundException);
    expect(cities.save).not.toHaveBeenCalled();
  });

  it('answers 409 for a duplicate city', async () => {
    cities.save.mockRejectedValue(
      new QueryFailedError('', [], { code: '23505' } as never),
    );

    await expect(
      service.create(dto, { id: 'user-1', role: 'ADMIN' }),
    ).rejects.toThrow(ConflictException);
  });
});
