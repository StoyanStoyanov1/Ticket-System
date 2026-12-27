import { generateKeyPairSync } from 'node:crypto';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { AccessTokenVerifier } from '../../src/services/access-token.verifier.js';
import type { AuthenticatedRequest } from '../../src/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../src/guards/jwt-auth.guard.js';

const keys = () =>
  generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });

const { privateKey, publicKey } = keys();
const jwt = new JwtService({
  publicKey,
  verifyOptions: { algorithms: ['RS256'] },
});
const guard = new JwtAuthGuard(new AccessTokenVerifier(jwt));

const sign = (key: string, expiresIn: number) =>
  new JwtService().signAsync(
    { sub: 'user-1', role: 'USER' },
    { privateKey: key, algorithm: 'RS256', expiresIn },
  );

const contextFor = (request: AuthenticatedRequest) =>
  ({ switchToHttp: () => ({ getRequest: () => request }) }) as ExecutionContext;

describe('JwtAuthGuard', () => {
  it('attaches the user for a valid token', async () => {
    const request: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${await sign(privateKey, 60)}` },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'user-1', role: 'USER' });
  });

  it.each([
    ['there is no header', async () => undefined],
    ['the Bearer prefix is missing', async () => sign(privateKey, 60)],
    [
      'the token is expired',
      async () => `Bearer ${await sign(privateKey, -10)}`,
    ],
    [
      'the token is signed with another key',
      async () => `Bearer ${await sign(keys().privateKey, 60)}`,
    ],
  ])('rejects the request when %s', async (_case, header) => {
    const request = { headers: { authorization: await header() } };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
