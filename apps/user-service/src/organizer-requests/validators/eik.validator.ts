import { registerDecorator, ValidationOptions } from 'class-validator';

const checksum = (digits: number[], weights: number[]) =>
  weights.reduce((sum, weight, index) => sum + weight * digits[index], 0) % 11;

const controlDigit = (
  digits: number[],
  weights: number[],
  fallbackWeights: number[],
) => {
  const first = checksum(digits, weights);
  return first < 10 ? first : checksum(digits, fallbackWeights) % 10;
};

export function isValidEik(value: unknown): boolean {
  if (typeof value !== 'string' || !/^(\d{9}|\d{13})$/.test(value)) {
    return false;
  }
  const digits = Array.from(value, Number);
  const isMainValid =
    controlDigit(
      digits,
      [1, 2, 3, 4, 5, 6, 7, 8],
      [3, 4, 5, 6, 7, 8, 9, 10],
    ) === digits[8];
  if (digits.length === 9) {
    return isMainValid;
  }
  return (
    isMainValid &&
    controlDigit(digits.slice(8), [2, 7, 3, 5], [4, 9, 5, 7]) === digits[12]
  );
}

export function IsEik(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isEik',
      target: target.constructor,
      propertyName,
      options: { message: 'eik is not a valid EIK', ...options },
      validator: { validate: isValidEik },
    });
}
