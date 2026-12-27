import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor } from '../../../src/common/cursor.js';

describe('cursor', () => {
  const cursor = {
    createdAt: new Date('2026-01-01T10:00:00.123Z'),
    id: '00000000-0000-4000-8000-000000000000',
  };
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');

  it('keeps the value through encoding', () => {
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it.each([
    'abc',
    encode(null),
    encode(['x', 'y']),
    encode([cursor.createdAt]),
  ])('rejects %s', (value) => {
    expect(() => decodeCursor(value)).toThrow(BadRequestException);
  });
});
