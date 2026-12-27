import { beforeAll, describe, expect, it } from 'vitest';
import { PasswordService } from '../../../src/auth/services/password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();
  let hash: string;

  beforeAll(async () => {
    await service.onModuleInit();
    hash = await service.hash('Parola1!');
  });

  it('hashes with argon2id and never keeps the plain password', () => {
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(hash).not.toContain('Parola1!');
  });

  it('accepts the correct password', async () => {
    await expect(service.verify(hash, 'Parola1!')).resolves.toBe(true);
  });

  it('rejects a wrong password', async () => {
    await expect(service.verify(hash, 'Parola2!')).resolves.toBe(false);
  });

  it('returns false when there is no user hash', async () => {
    await expect(service.verify(undefined, 'Parola1!')).resolves.toBe(false);
  });
});
