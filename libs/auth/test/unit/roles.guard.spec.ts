import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { Roles } from '../../src/decorators/roles.decorator.js';
import { RolesGuard } from '../../src/guards/roles.guard.js';

@Roles(['ADMIN'])
class AdminController {}

class OpenController {}

const handler = () => undefined;

const contextFor = (controller: typeof AdminController, role?: string) =>
  ({
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ user: role && { id: '1', role } }),
    }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows a user with the required role', () => {
    expect(guard.canActivate(contextFor(AdminController, 'ADMIN'))).toBe(true);
  });

  it.each(['USER', 'ORGANIZER', undefined])('rejects the role %s', (role) => {
    expect(() => guard.canActivate(contextFor(AdminController, role))).toThrow(
      ForbiddenException,
    );
  });

  it('allows everyone when no role is required', () => {
    expect(guard.canActivate(contextFor(OpenController, 'USER'))).toBe(true);
  });
});
