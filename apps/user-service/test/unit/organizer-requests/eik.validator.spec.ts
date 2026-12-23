import { describe, expect, it } from 'vitest';
import { isValidEik } from '../../../src/organizer-requests/validators/eik.validator.js';

describe('isValidEik', () => {
  it.each(['123456786', '831650349', '121644736', '1216447360001'])(
    'accepts %s',
    (eik) => {
      expect(isValidEik(eik)).toBe(true);
    },
  );

  it.each([
    '123456789',
    '1216447360000',
    '12345',
    '12345678a',
    '',
    123456786,
    undefined,
  ])('rejects %s', (eik) => {
    expect(isValidEik(eik)).toBe(false);
  });
});
