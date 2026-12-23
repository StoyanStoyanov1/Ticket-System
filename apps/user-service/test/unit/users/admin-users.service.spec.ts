import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminUsersService } from '../../../src/users/services/admin-users.service.js';
import { Role } from '../../../src/users/entities/user.entity.js';

describe('AdminUsersService', () => {
  const users = { update: vi.fn(), existsBy: vi.fn() };
  const service = new AdminUsersService(users as never);

  beforeEach(() => vi.resetAllMocks());

  it('turns an organizer back into a user', async () => {
    users.update.mockResolvedValue({ affected: 1 });

    await service.removeOrganizerRole('user-1');

    expect(users.update).toHaveBeenCalledWith(
      { id: 'user-1', role: Role.ORGANIZER },
      { role: Role.USER },
    );
  });

  it('answers 404 for a missing user', async () => {
    users.update.mockResolvedValue({ affected: 0 });
    users.existsBy.mockResolvedValue(false);

    await expect(service.removeOrganizerRole('user-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('answers 409 when the user is not an organizer', async () => {
    users.update.mockResolvedValue({ affected: 0 });
    users.existsBy.mockResolvedValue(true);

    await expect(service.removeOrganizerRole('user-1')).rejects.toThrow(
      ConflictException,
    );
  });
});
