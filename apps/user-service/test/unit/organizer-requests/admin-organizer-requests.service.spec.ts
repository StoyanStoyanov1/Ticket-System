import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OutboxService } from '@app/messaging';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role, User } from '../../../src/users/entities/user.entity.js';
import { AdminOrganizerRequestsService } from '../../../src/organizer-requests/services/admin-organizer-requests.service.js';
import {
  OrganizerRequest,
  OrganizerRequestStatus,
} from '../../../src/organizer-requests/entities/organizer-request.entity.js';

describe('AdminOrganizerRequestsService', () => {
  const manager = { update: vi.fn(), findOneBy: vi.fn() };
  const requests = {
    manager: { transaction: vi.fn((work) => work(manager)) },
  };
  const request = { id: 'request-1', userId: 'user-1' };
  const outbox = { add: vi.fn() };
  let service: AdminOrganizerRequestsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    manager.update.mockResolvedValue({ affected: 1 });
    manager.findOneBy.mockResolvedValue(request);
    const module = await Test.createTestingModule({
      providers: [
        AdminOrganizerRequestsService,
        { provide: OutboxService, useValue: outbox },
        { provide: getRepositoryToken(OrganizerRequest), useValue: requests },
      ],
    }).compile();
    service = module.get(AdminOrganizerRequestsService);
  });

  it('approves the request and makes the user an organizer in one transaction', async () => {
    await service.approve('request-1', 'admin-1');

    expect(requests.manager.transaction).toHaveBeenCalledOnce();
    expect(manager.update).toHaveBeenCalledWith(
      OrganizerRequest,
      { id: 'request-1', status: OrganizerRequestStatus.PENDING },
      expect.objectContaining({
        status: OrganizerRequestStatus.APPROVED,
        reviewedBy: 'admin-1',
      }),
    );
    expect(manager.update).toHaveBeenCalledWith(
      User,
      { id: 'user-1', role: Role.USER },
      { role: Role.ORGANIZER },
    );
  });

  it('rejects with a reason without changing the role', async () => {
    await service.reject('request-1', 'admin-1', 'Bad EIK');

    expect(manager.update).toHaveBeenCalledOnce();
    expect(manager.update).toHaveBeenCalledWith(
      OrganizerRequest,
      expect.anything(),
      expect.objectContaining({
        status: OrganizerRequestStatus.REJECTED,
        rejectReason: 'Bad EIK',
      }),
    );
  });

  it.each([
    ['APPROVED', null],
    ['REJECTED', 'Bad EIK'],
  ])('tells the applicant about %s', async (decision, reason) => {
    await (reason
      ? service.reject('request-1', 'admin-1', reason)
      : service.approve('request-1', 'admin-1'));

    expect(outbox.add).toHaveBeenCalledWith(
      manager,
      'organizer-request-reviewed',
      'user-1',
      { userId: 'user-1', decision, reason },
    );
  });

  it('answers 409 for an already reviewed request', async () => {
    manager.update.mockResolvedValue({ affected: 0 });

    await expect(service.approve('request-1', 'admin-1')).rejects.toThrow(
      ConflictException,
    );
    expect(manager.update).toHaveBeenCalledOnce();
    expect(outbox.add).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing request', async () => {
    manager.update.mockResolvedValue({ affected: 0 });
    manager.findOneBy.mockResolvedValue(null);

    await expect(service.approve('request-1', 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
