import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OutboxService } from '@app/messaging';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ChangeRequestStatus,
  EventChangeRequest,
} from '../../../src/events/entities/event-change-request.entity.js';
import { EventCacheService } from '../../../src/events/services/event-cache.service.js';
import { AdminChangeRequestsService } from '../../../src/events/services/admin-change-requests.service.js';

describe('AdminChangeRequestsService', () => {
  const manager = { update: vi.fn(), findOneBy: vi.fn(), findOne: vi.fn() };
  const requests = {
    manager: { transaction: vi.fn((work) => work(manager)) },
  };
  const cache = { invalidate: vi.fn() };
  const outbox = { add: vi.fn() };
  let service: AdminChangeRequestsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    manager.update.mockResolvedValue({ affected: 1 });
    manager.findOneBy.mockResolvedValue({ eventId: 'event-1', changes: {} });
    const module = await Test.createTestingModule({
      providers: [
        AdminChangeRequestsService,
        { provide: EventCacheService, useValue: cache },
        { provide: OutboxService, useValue: outbox },
        {
          provide: getRepositoryToken(EventChangeRequest),
          useValue: requests,
        },
      ],
    }).compile();
    service = module.get(AdminChangeRequestsService);
  });

  it('rejects a pending request without touching the event', async () => {
    await service.reject('request-1', 'admin-1', 'No');

    expect(cache.invalidate).not.toHaveBeenCalled();
    expect(manager.update).toHaveBeenCalledOnce();
    expect(manager.update).toHaveBeenCalledWith(
      EventChangeRequest,
      { id: 'request-1', status: ChangeRequestStatus.PENDING },
      expect.objectContaining({
        status: ChangeRequestStatus.REJECTED,
        rejectReason: 'No',
      }),
    );
  });

  it('answers 409 for a removed event', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(service.approve('request-1', 'admin-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('answers 409 for a reviewed request', async () => {
    manager.update.mockResolvedValue({ affected: 0 });

    await expect(service.approve('request-1', 'admin-1')).rejects.toThrow(
      ConflictException,
    );
    expect(manager.findOne).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing request', async () => {
    manager.findOneBy.mockResolvedValue(null);

    await expect(service.reject('request-1', 'admin-1', 'No')).rejects.toThrow(
      NotFoundException,
    );
  });
});
