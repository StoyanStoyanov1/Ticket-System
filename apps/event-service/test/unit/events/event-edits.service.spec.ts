import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Category } from '../../../src/categories/entities/category.entity.js';
import {
  Event,
  ReviewStatus,
} from '../../../src/events/entities/event.entity.js';
import { EventEditsService } from '../../../src/events/services/event-edits.service.js';

describe('EventEditsService', () => {
  const manager = {
    findOne: vi.fn(),
    findOneOrFail: vi.fn(),
    existsBy: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    insert: vi.fn(),
    create: vi.fn((_, value) => value),
    save: vi.fn(),
  };
  const events = {
    manager: { transaction: vi.fn((work) => work(manager)) },
  };
  const event = {
    id: 'event-1',
    organizerId: 'owner',
    addressId: 'address-1',
    version: 1,
    reviewStatus: ReviewStatus.PENDING,
    ticketTypes: [{ id: 'a' }, { id: 'b' }],
  };
  const dto = {
    title: 't',
    description: 'd',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    categoryId: 'category-1',
    address: { cityId: 'city-1', street: 's', venueName: 'v' },
    version: 1,
    ticketTypes: [
      { id: 'a', name: 'A', price: 1 },
      { id: 'b', name: 'B', price: 2 },
    ],
  };
  let service: EventEditsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    manager.findOne.mockResolvedValue(event);
    manager.existsBy.mockImplementation(
      async (entity, where) => !(entity === Category && 'parentId' in where),
    );
    manager.update.mockResolvedValue({ affected: 1 });
    manager.save.mockImplementation(async (value) => value);
    const module = await Test.createTestingModule({
      providers: [
        EventEditsService,
        { provide: getRepositoryToken(Event), useValue: events },
      ],
    }).compile();
    service = module.get(EventEditsService);
  });

  const approved = () =>
    manager.findOne.mockResolvedValue({
      ...event,
      reviewStatus: ReviewStatus.APPROVED,
    });

  it('changes an unapproved event and sends it to review again', async () => {
    const { applied } = await service.edit('event-1', dto, 'owner');

    expect(applied).toBe(true);
    expect(manager.update).toHaveBeenCalledWith(
      Event,
      { id: 'event-1', version: 1 },
      expect.objectContaining({ reviewStatus: ReviewStatus.PENDING }),
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('only records a change request for an approved event', async () => {
    approved();

    const { applied, result } = await service.edit('event-1', dto, 'owner');

    expect(applied).toBe(false);
    expect(result).toMatchObject({ eventId: 'event-1' });
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('does not remove ticket types of an approved event', async () => {
    approved();
    const fewer = { ...dto, ticketTypes: [dto.ticketTypes[0]] };

    await expect(service.edit('event-1', fewer, 'owner')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('answers 409 when a change is already waiting', async () => {
    approved();
    manager.save.mockRejectedValue(
      new QueryFailedError('', [], { code: '23505' } as never),
    );

    await expect(service.edit('event-1', dto, 'owner')).rejects.toThrow(
      ConflictException,
    );
  });

  it('answers 403 to another organizer', async () => {
    await expect(service.edit('event-1', dto, 'other')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('answers 409 for a stale version', async () => {
    await expect(
      service.edit('event-1', { ...dto, version: 2 }, 'owner'),
    ).rejects.toThrow(ConflictException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing event', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(service.edit('event-1', dto, 'owner')).rejects.toThrow(
      NotFoundException,
    );
  });
});
