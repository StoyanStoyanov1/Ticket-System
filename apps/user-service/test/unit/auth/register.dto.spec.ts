import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { RegisterDto } from '../../../src/auth/dto/register.dto.js';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const validate = (body: object) =>
  pipe.transform(body, { type: 'body', metatype: RegisterDto });
const valid = { email: 'ivan@example.com', password: 'Parola1!', name: 'Ivan' };

describe('RegisterDto', () => {
  it('normalizes the email and the name', async () => {
    const dto = await validate({
      ...valid,
      email: '  IVAN@Example.com ',
      name: ' Ivan ',
    });

    expect(dto).toMatchObject({ email: 'ivan@example.com', name: 'Ivan' });
  });

  it.each([
    ['too short', 'Par1!aa'],
    ['too long', `Aa1!${'a'.repeat(61)}`],
    ['without a lowercase letter', 'PAROLA1!'],
    ['without an uppercase letter', 'parola1!'],
    ['without a digit', 'Parola!!'],
    ['without a special character', 'Parola11'],
    ['with a space', 'Parola 1!'],
    ['with Cyrillic letters', '\u041f\u0430\u0440\u043e\u043b\u04301!'],
  ])('rejects a password %s', async (_case, password) => {
    await expect(validate({ ...valid, password })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('accepts a password of exactly 64 characters', async () => {
    await expect(
      validate({ ...valid, password: `Aa1!${'a'.repeat(60)}` }),
    ).resolves.toBeDefined();
  });

  it('rejects a role sent by the client', async () => {
    await expect(validate({ ...valid, role: 'ADMIN' })).rejects.toThrow(
      BadRequestException,
    );
  });
});
