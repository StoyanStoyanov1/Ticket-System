import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { TicketType } from '../../../src/events/entities/ticket-type.entity.js';
import { planTicketTypeChanges } from '../../../src/events/services/ticket-type-changes.js';

describe('planTicketTypeChanges', () => {
  const current = [{ id: 'a' }, { id: 'b' }] as TicketType[];
  const ticket = { name: 'VIP', price: 1 };

  it('finds the removed ticket types', () => {
    const requested = [
      { ...ticket, id: 'a' },
      { ...ticket, quantity: 5 },
    ];

    expect(planTicketTypeChanges(current, requested)).toEqual({
      removedIds: ['b'],
    });
  });

  it.each([
    ['a new type without quantity', [ticket]],
    ['an unknown id', [{ ...ticket, id: 'x' }]],
    [
      'a repeated id',
      [
        { ...ticket, id: 'a' },
        { ...ticket, id: 'a' },
      ],
    ],
    ['a new quantity', [{ ...ticket, id: 'a', quantity: 5 }]],
  ])('rejects %s', (_, requested) => {
    expect(() => planTicketTypeChanges(current, requested)).toThrow(
      BadRequestException,
    );
  });
});
