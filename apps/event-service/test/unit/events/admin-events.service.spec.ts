import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Event,
  ReviewStatus,
} from '../../../src/events/entities/event.entity.js';
import { EventCacheService } from '../../../src/events/services/event-cache.service.js';
import { AdminEventsService } from '../../../src/events/services/admin-events.service.js';

describe('AdminEventsService', () => {
  const events = { update: vi.fn(), findOne: vi.fn() };
  let service: AdminEventsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    events.update.mockResolvedValue({ affected: 1 });
    events.findOne.mockResolvedValue({ id: 'event-1' });
    const module = await Test.createTestingModule({
      providers: [
        AdminEventsService,
        { provide: EventCacheService, useValue: { invalidate: vi.fn() } },
        { provide: getRepositoryToken(Event), useValue: events },
      ],
    }).compile();
    service = module.get(AdminEventsService);
  });

  it('reviews only a pending event that is not deleted', async () => {
    await service.reject('event-1', 'admin-1', 'No');

    expect(events.update).toHaveBeenCalledWith(
      {
        id: 'event-1',
        reviewStatus: ReviewStatus.PENDING,
        deletedAt: IsNull(),
      },
      {
        reviewStatus: ReviewStatus.REJECTED,
        reviewedBy: 'admin-1',
        rejectReason: 'No',
      },
    );
  });

  it('answers 409 for a reviewed event', async () => {
    events.update.mockResolvedValue({ affected: 0 });

    await expect(service.approve('event-1', 'admin-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('answers 404 for a missing event', async () => {
    events.findOne.mockResolvedValue(null);

    await expect(service.approve('event-1', 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
