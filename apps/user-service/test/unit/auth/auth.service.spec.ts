import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OutboxService } from '@app/messaging';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role, User } from '../../../src/users/entities/user.entity.js';
import { AuthService } from '../../../src/auth/services/auth.service.js';
import { PasswordService } from '../../../src/auth/services/password.service.js';
import { TokenService } from '../../../src/auth/services/token.service.js';

describe('AuthService', () => {
  const users = {
    create: vi.fn((user) => user),
    save: vi.fn(),
    findOne: vi.fn(),
    findOneBy: vi.fn(),
    manager: { transaction: vi.fn() },
  };
  const outbox = { add: vi.fn() };
  const passwords = { hash: vi.fn(), verify: vi.fn() };
  const tokens = { issue: vi.fn(), consume: vi.fn(), revoke: vi.fn() };
  const credentials = { email: 'ivan@example.com', password: 'Parola1!' };
  const pair = { accessToken: 'a', refreshToken: 'r' };
  let service: AuthService;

  beforeEach(async () => {
    vi.resetAllMocks();
    users.create.mockImplementation((user) => user);
    users.manager.transaction.mockImplementation((work) =>
      work({ getRepository: () => users }),
    );
    tokens.issue.mockResolvedValue(pair);
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: users },
        { provide: PasswordService, useValue: passwords },
        { provide: TokenService, useValue: tokens },
        { provide: OutboxService, useValue: outbox },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  describe('register', () => {
    const dto = { ...credentials, name: 'Ivan' };

    it('saves the password hash and does not return it', async () => {
      passwords.hash.mockResolvedValue('hashed');
      users.save.mockImplementation(async (user) => ({
        ...user,
        id: 'user-1',
        role: Role.USER,
      }));

      const result = await service.register(dto);

      expect(users.save).toHaveBeenCalledWith({
        email: dto.email,
        passwordHash: 'hashed',
        name: 'Ivan',
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('stores user-registered without the password', async () => {
      passwords.hash.mockResolvedValue('hashed');
      users.save.mockImplementation(async (user) => ({
        ...user,
        id: 'user-1',
      }));

      await service.register(dto);

      expect(outbox.add).toHaveBeenCalledWith(
        expect.anything(),
        'user-registered',
        'user-1',
        { userId: 'user-1', email: dto.email, name: 'Ivan' },
      );
    });

    it('answers 409 for a registered email', async () => {
      const driverError = Object.assign(new Error('duplicate'), {
        code: '23505',
      });
      users.save.mockRejectedValue(
        new QueryFailedError('insert', [], driverError),
      );

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('does not hide other database errors', async () => {
      users.save.mockRejectedValue(new Error('connection lost'));

      await expect(service.register(dto)).rejects.toThrow('connection lost');
    });
  });

  describe('login', () => {
    it('issues tokens for correct credentials', async () => {
      users.findOne.mockResolvedValue({
        id: 'user-1',
        role: Role.USER,
        passwordHash: 'hashed',
      });
      passwords.verify.mockResolvedValue(true);

      await expect(service.login(credentials)).resolves.toEqual(pair);
    });

    it('rejects a wrong password', async () => {
      users.findOne.mockResolvedValue({ id: 'user-1', passwordHash: 'hashed' });
      passwords.verify.mockResolvedValue(false);

      await expect(service.login(credentials)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(tokens.issue).not.toHaveBeenCalled();
    });

    it('still verifies a password for an unknown email', async () => {
      users.findOne.mockResolvedValue(null);
      passwords.verify.mockResolvedValue(false);

      await expect(service.login(credentials)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(passwords.verify).toHaveBeenCalledWith(
        undefined,
        credentials.password,
      );
    });
  });

  describe('refresh', () => {
    it('issues a new pair with the current role from the database', async () => {
      const user = { id: 'user-1', role: Role.ORGANIZER };
      tokens.consume.mockResolvedValue('user-1');
      users.findOneBy.mockResolvedValue(user);

      await expect(service.refresh('token')).resolves.toEqual(pair);
      expect(tokens.issue).toHaveBeenCalledWith(user);
    });

    it('rejects an invalid refresh token', async () => {
      tokens.consume.mockResolvedValue(null);

      await expect(service.refresh('token')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(tokens.issue).not.toHaveBeenCalled();
    });
  });
});
