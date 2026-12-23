import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser } from '../decorators/current-user.decorator.js';

@Injectable()
export class AccessTokenVerifier {
  constructor(private readonly jwt: JwtService) {}

  async verify(token: string): Promise<AuthUser> {
    const { sub, role } = await this.jwt.verifyAsync<{
      sub: string;
      role: string;
    }>(token);
    return { id: sub, role };
  }
}
