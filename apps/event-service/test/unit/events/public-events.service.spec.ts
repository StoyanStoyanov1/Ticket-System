import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Event,
  ReviewStatus,
} from '../../../src/events/entities/event.entity.js';
import { EventCacheService } from '../../../src/events/services/event-cache.service.js';
import { applyPublicEventFilters } from '../../../src/events/services/public-event-filters.js';
import { PublicEventsService } from '../../../src/events/services/public-events.service.js';

describe('PublicEventsService', () => {
  const query = {
    leftJoinAndSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    getOne: vi.fn(),
  };
  const events = { createQueryBuilder: vi.fn(() => query) };
  const cache = {
    detail: vi.fn((_id: string, load: () => Promise<unknown>) => load()),
  };
  const event = {
    id: 'event-1',
    organizerId: 'organizer-1',
    reviewStatus: ReviewStatus.APPROVED,
    version: 2,
    category: { id: 'c', name: 'Drama', slug: 'drama' },
    address: {
      street: 's',
      venueName: 'v',
      city: { id: 'i', name: 'n', country: { id: 'o', name: 'm' } },
    },
    ticketTypes: [
      { id: 'vip', name: 'VIP', price: '80.00', initialQuantity: 10 },
      { id: 'normal', name: 'Normal', price: '30.00', initialQuantity: 90 },
    ],
  };
  const owner = { id: 'organizer-1', role: 'ORGANIZER' as const };
  const stranger = { id: 'organizer-2', role: 'ORGANIZER' as const };
  const admin = { id: 'admin-1', role: 'ADMIN' as const };
  const user = { id: 'user-1', role: 'USER' as const };
  let service: PublicEventsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    query.getOne.mockResolvedValue(event);
    const module = await Test.createTestingModule({
      providers: [
        PublicEventsService,
        { provide: EventCacheService, useValue: cache },
        { provide: getRepositoryToken(Event), useValue: events },
      ],
    }).compile();
    service = module.get(PublicEventsService);
  });

  it.each([undefined, user])(
    'caches the public view for %o',
    async (viewer) => {
      const found = await service.findOne('event-1', viewer);

      expect(cache.detail).toHaveBeenCalled();
      expect(found).not.toHaveProperty('organizerId');
      expect(found).not.toHaveProperty('version');
      expect(found.ticketTypes).toEqual([
        { id: 'normal', name: 'Normal', price: '30.00' },
        { id: 'vip', name: 'VIP', price: '80.00' },
      ]);
    },
  );

  it.each([owner, admin])(
    'reads everything from the database for $role',
    async (viewer) => {
      await expect(service.findOne('event-1', viewer)).resolves.toBe(event);
      expect(cache.detail).not.toHaveBeenCalled();
    },
  );

  it('hides an unapproved event from others', async () => {
    query.getOne.mockResolvedValue({
      ...event,
      reviewStatus: ReviewStatus.PENDING,
    });

    for (const viewer of [undefined, user, stranger]) {
      await expect(service.findOne('event-1', viewer)).rejects.toThrow(
        NotFoundException,
      );
    }
    await expect(service.findOne('event-1', owner)).resolves.toBeDefined();
  });

  it.each([
    { from: '2027-02-01T00:00:00Z', to: '2027-01-01T00:00:00Z' },
    { minPrice: 50, maxPrice: 10 },
  ])('rejects the range %o', (range) => {
    expect(() =>
      applyPublicEventFilters({} as never, { limit: 20, ...range }),
    ).toThrow(BadRequestException);
  });
});
