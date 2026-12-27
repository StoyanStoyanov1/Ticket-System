import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';

const REFRESH_TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
  ) {}

  async issue(user: Pick<User, 'id' | 'role'>) {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
    });
    const refreshToken = randomBytes(32).toString('base64url');
    const newRefreshToken = this.refreshTokens.create({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_LIFETIME_MS),
    });
    await this.refreshTokens.save(newRefreshToken);
    return { accessToken, refreshToken };
  }

  async consume(refreshToken: string): Promise<string | null> {
    const tokenHash = hashToken(refreshToken);
    const { affected } = await this.refreshTokens.update(
      { tokenHash, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      { revokedAt: new Date() },
    );
    if (!affected) {
      return null;
    }
    const { userId } = await this.refreshTokens.findOneByOrFail({ tokenHash });
    return userId;
  }

  async revoke(refreshToken: string, userId: string): Promise<void> {
    await this.refreshTokens.update(
      { tokenHash: hashToken(refreshToken), userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }
}
