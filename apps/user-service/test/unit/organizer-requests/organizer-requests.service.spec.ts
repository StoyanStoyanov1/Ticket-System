import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role, User } from '../../../src/users/entities/user.entity.js';
import { OrganizerRequest } from '../../../src/organizer-requests/entities/organizer-request.entity.js';
import { OrganizerRequestsService } from '../../../src/organizer-requests/services/organizer-requests.service.js';

describe('OrganizerRequestsService', () => {
  const requests = { create: vi.fn(), save: vi.fn(), find: vi.fn() };
  const users = { findOneBy: vi.fn() };
  const dto = {
    organizationName: 'F',
    eik: '123456786',
    phone: '+359888123456',
    description: 'd',
  };
  let service: OrganizerRequestsService;

  beforeEach(async () => {
    vi.resetAllMocks();
    requests.create.mockImplementation((request) => request);
    const module = await Test.createTestingModule({
      providers: [
        OrganizerRequestsService,
        { provide: getRepositoryToken(OrganizerRequest), useValue: requests },
        { provide: getRepositoryToken(User), useValue: users },
      ],
    }).compile();
    service = module.get(OrganizerRequestsService);
  });

  it('creates a request for the logged in user', async () => {
    users.findOneBy.mockResolvedValue({ role: Role.USER });
    requests.save.mockImplementation(async (request) => ({
      ...request,
      id: 'request-1',
    }));

    await expect(service.create('user-1', dto)).resolves.toMatchObject({
      id: 'request-1',
      ...dto,
    });
    expect(requests.create).toHaveBeenCalledWith({ userId: 'user-1', ...dto });
  });

  it.each([Role.ORGANIZER, Role.ADMIN])(
    'answers 403 for the role %s',
    async (role) => {
      users.findOneBy.mockResolvedValue({ role });

      await expect(service.create('user-1', dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(requests.save).not.toHaveBeenCalled();
    },
  );

  it('answers 409 when there is already a pending request', async () => {
    users.findOneBy.mockResolvedValue({ role: Role.USER });
    const driverError = Object.assign(new Error('duplicate'), {
      code: '23505',
    });
    requests.save.mockRejectedValue(
      new QueryFailedError('insert', [], driverError),
    );

    await expect(service.create('user-1', dto)).rejects.toThrow(
      ConflictException,
    );
  });
});
