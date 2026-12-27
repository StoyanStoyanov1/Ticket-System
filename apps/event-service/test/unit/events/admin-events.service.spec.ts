import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OutboxService } from '@app/messaging';
import { IsNull } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Event,
  ReviewStatus,
} from '../../../src/events/entities/event.entity.js';
import { EventCacheService } from '../../../src/events/services/event-cache.service.js';
import { AdminEventsService } from '../../../src/events/services/admin-events.service.js';

describe('AdminEventsService', () => {
  const events = {
    update: vi.fn(),
    findOne: vi.fn(),
    manager: {
      transaction: vi.fn((work) =>
        work({
          getRepository: () => events,
          query: () => Promise.resolve([{ id: 'category-1' }]),
        }),
      ),
    },
  };
  const cache = { invalidate: vi.fn() };
  const outbox = { add: vi.fn() };
  let service: AdminEventsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    events.update.mockResolvedValue({ affected: 1 });
    events.findOne.mockResolvedValue({
      id: 'event-1',
      organizerId: 'organizer-1',
      title: 'Concert',
      startsAt: new Date(),
      ticketTypes: [],
    });
    const module = await Test.createTestingModule({
      providers: [
        AdminEventsService,
        { provide: EventCacheService, useValue: cache },
        { provide: OutboxService, useValue: outbox },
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

  it('clears the cache after an approval', async () => {
    await service.approve('event-1', 'admin-1');

    expect(cache.invalidate).toHaveBeenCalledWith('event-1');
  });

  it('keeps the cache after a rejection', async () => {
    await service.reject('event-1', 'admin-1', 'No');

    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it('stores the decision and the new event after an approval', async () => {
    await service.approve('event-1', 'admin-1');

    expect(outbox.add.mock.calls.map(([, topic]) => topic)).toEqual([
      'event-reviewed',
      'event-created',
    ]);
  });

  it('sends the categories with the new event', async () => {
    await service.approve('event-1', 'admin-1');

    expect(outbox.add).toHaveBeenCalledWith(
      expect.anything(),
      'event-created',
      'event-1',
      expect.objectContaining({ categoryIds: ['category-1'] }),
    );
  });

  it('stores only the decision after a rejection', async () => {
    await service.reject('event-1', 'admin-1', 'No');

    expect(outbox.add).toHaveBeenCalledOnce();
    expect(outbox.add).toHaveBeenCalledWith(
      expect.anything(),
      'event-reviewed',
      'event-1',
      expect.objectContaining({ decision: 'REJECTED', reason: 'No' }),
    );
  });

  it('answers 409 for a reviewed event', async () => {
    events.update.mockResolvedValue({ affected: 0 });

    await expect(service.approve('event-1', 'admin-1')).rejects.toThrow(
      ConflictException,
    );
    expect(outbox.add).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing event', async () => {
    events.findOne.mockResolvedValue(null);

    await expect(service.approve('event-1', 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
