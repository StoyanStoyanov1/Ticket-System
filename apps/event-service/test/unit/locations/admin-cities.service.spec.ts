import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Address } from '../../../src/locations/entities/address.entity.js';
import {
  City,
  CityStatus,
} from '../../../src/locations/entities/city.entity.js';
import { AdminCitiesService } from '../../../src/locations/services/admin-cities.service.js';
import { CitiesService } from '../../../src/locations/services/cities.service.js';

describe('AdminCitiesService', () => {
  const manager = { findOneBy: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const cities = {
    update: vi.fn(),
    manager: {
      ...manager,
      transaction: vi.fn((work) => work(manager)),
    },
  };
  let service: AdminCitiesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    cities.update.mockResolvedValue({ affected: 1 });
    manager.findOneBy.mockResolvedValue({ status: CityStatus.PENDING });
    const module = await Test.createTestingModule({
      providers: [
        AdminCitiesService,
        { provide: CitiesService, useValue: {} },
        { provide: getRepositoryToken(City), useValue: cities },
      ],
    }).compile();
    service = module.get(AdminCitiesService);
  });

  it('approves only a pending city', async () => {
    await service.approve('city-1');

    expect(cities.update).toHaveBeenCalledWith(
      { id: 'city-1', status: CityStatus.PENDING },
      { status: CityStatus.APPROVED },
    );
  });

  it('answers 409 for an already approved city', async () => {
    cities.update.mockResolvedValue({ affected: 0 });

    await expect(service.approve('city-1')).rejects.toThrow(ConflictException);
  });

  it('moves the addresses and deletes the city in one transaction', async () => {
    await service.replace('wrong', 'right');

    expect(cities.manager.transaction).toHaveBeenCalledOnce();
    expect(manager.update).toHaveBeenCalledWith(
      Address,
      { cityId: 'wrong' },
      { cityId: 'right' },
    );
    expect(manager.delete).toHaveBeenCalledWith(City, { id: 'wrong' });
  });

  it('does not replace a city with itself', async () => {
    await expect(service.replace('city-1', 'city-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('does not replace an approved city', async () => {
    manager.findOneBy.mockResolvedValue({ status: CityStatus.APPROVED });

    await expect(service.replace('wrong', 'right')).rejects.toThrow(
      ConflictException,
    );
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing city', async () => {
    manager.findOneBy.mockResolvedValue(null);

    await expect(service.replace('wrong', 'right')).rejects.toThrow(
      NotFoundException,
    );
  });
});
