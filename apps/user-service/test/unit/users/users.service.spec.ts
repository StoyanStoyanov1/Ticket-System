import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { UsersService } from '../../../src/users/services/users.service.js';

describe('UsersService', () => {
  const users = { findOneBy: vi.fn() };
  const service = new UsersService(users as never);

  it('returns the profile without sensitive fields', async () => {
    users.findOneBy.mockResolvedValue({
      id: 'user-1',
      email: 'ivan@example.com',
      name: 'Ivan',
      role: 'USER',
      createdAt: new Date(0),
      passwordHash: 'hashed',
    });

    const profile = await service.getProfile('user-1');

    expect(Object.keys(profile)).toEqual([
      'id',
      'email',
      'name',
      'role',
      'createdAt',
    ]);
  });

  it('answers 401 when the user no longer exists', async () => {
    users.findOneBy.mockResolvedValue(null);

    await expect(service.getProfile('user-1')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
