import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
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

  it('lets the primary admin make a user an admin', async () => {
    users.existsBy.mockResolvedValue(true);
    users.update.mockResolvedValue({ affected: 1 });

    await service.grantAdminRole('user-1', 'primary');

    expect(users.existsBy).toHaveBeenCalledWith({
      id: 'primary',
      isPrimaryAdmin: true,
    });
    expect(users.update).toHaveBeenCalledWith(
      { id: 'user-1', role: Role.USER },
      { role: Role.ADMIN },
    );
  });

  it.each(['grantAdminRole', 'revokeAdminRole'] as const)(
    'refuses %s from anyone but the primary admin',
    async (action) => {
      users.existsBy.mockResolvedValue(false);

      await expect(service[action]('user-1', 'admin-2')).rejects.toThrow(
        ForbiddenException,
      );
      expect(users.update).not.toHaveBeenCalled();
    },
  );

  it('keeps the primary admin', async () => {
    users.existsBy.mockResolvedValue(true);

    await expect(service.revokeAdminRole('primary', 'primary')).rejects.toThrow(
      ConflictException,
    );
    expect(users.update).not.toHaveBeenCalled();
  });
});
