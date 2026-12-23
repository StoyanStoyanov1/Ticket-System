import { ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../decorators/current-user.decorator.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { AccessTokenVerifier } from '../services/access-token.verifier.js';

@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  constructor(verifier: AccessTokenVerifier) {
    super(verifier);
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.headers.authorization) {
      return true;
    }
    return super.canActivate(context);
  }
}
