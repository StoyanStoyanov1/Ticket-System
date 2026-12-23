import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TOPICS } from '@app/contracts';
import { OutboxService } from '@app/messaging';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { LoginDto } from '../dto/login.dto.js';
import { RegisterDto } from '../dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly outbox: OutboxService,
  ) {}

  async register({ email, password, name }: RegisterDto) {
    const passwordHash = await this.passwords.hash(password);
    try {
      const user = await this.saveNewUser({ email, passwordHash, name });
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  private saveNewUser(values: Pick<User, 'email' | 'passwordHash' | 'name'>) {
    return this.users.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const user = await users.save(users.create(values));
      await this.outbox.add(manager, TOPICS.userRegistered, user.id, {
        userId: user.id,
        email: user.email,
        name: user.name,
      });
      return user;
    });
  }

  async login({ email, password }: LoginDto) {
    const user = await this.users.findOne({
      where: { email },
      select: { id: true, role: true, passwordHash: true },
    });
    const isValid = await this.passwords.verify(user?.passwordHash, password);
    if (!user || !isValid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokens.issue(user);
  }

  async refresh(refreshToken: string) {
    const userId = await this.tokens.consume(refreshToken);
    const user = userId ? await this.users.findOneBy({ id: userId }) : null;
    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.tokens.issue(user);
  }

  logout(refreshToken: string, userId: string) {
    return this.tokens.revoke(refreshToken, userId);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
  );
}
