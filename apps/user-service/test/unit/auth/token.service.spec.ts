import { createHash } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../../../src/users/entities/user.entity.js';
import { RefreshToken } from '../../../src/auth/entities/refresh-token.entity.js';
import { TokenService } from '../../../src/auth/services/token.service.js';

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

describe('TokenService', () => {
  const jwt = { signAsync: vi.fn() };
  const refreshTokens = {
    create: vi.fn((token) => token),
    save: vi.fn(),
    update: vi.fn(),
    findOneByOrFail: vi.fn(),
  };
  let service: TokenService;

  beforeEach(async () => {
    vi.clearAllMocks();
    jwt.signAsync.mockResolvedValue('access-token');
    const module = await Test.createTestingModule({
      providers: [
        TokenService,
        { provide: JwtService, useValue: jwt },
        { provide: getRepositoryToken(RefreshToken), useValue: refreshTokens },
      ],
    }).compile();
    service = module.get(TokenService);
  });

  it('signs the user id and role and stores only the hash of the refresh token', async () => {
    const { accessToken, refreshToken } = await service.issue({
      id: 'user-1',
      role: Role.USER,
    });

    expect(accessToken).toBe('access-token');
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'user-1',
      role: Role.USER,
    });
    const stored = refreshTokens.save.mock.calls[0][0];
    expect(stored.tokenHash).toBe(sha256(refreshToken));
    expect(JSON.stringify(stored)).not.toContain(refreshToken);
  });

  it('returns the owner when the refresh token is consumed', async () => {
    refreshTokens.update.mockResolvedValue({ affected: 1 });
    refreshTokens.findOneByOrFail.mockResolvedValue({ userId: 'user-1' });

    await expect(service.consume('token')).resolves.toBe('user-1');
  });

  it('returns null for a used, revoked or expired refresh token', async () => {
    refreshTokens.update.mockResolvedValue({ affected: 0 });

    await expect(service.consume('token')).resolves.toBeNull();
    expect(refreshTokens.findOneByOrFail).not.toHaveBeenCalled();
  });

  it('revokes only a token that belongs to the user', async () => {
    await service.revoke('token', 'user-1');

    expect(refreshTokens.update).toHaveBeenCalledWith(
      expect.objectContaining({ tokenHash: sha256('token'), userId: 'user-1' }),
      { revokedAt: expect.any(Date) },
    );
  });
});
