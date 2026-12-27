import { BadRequestException } from '@nestjs/common';
import { UpdateTicketTypeDto } from '../dto/ticket-type.dto.js';
import { TicketType } from '../entities/ticket-type.entity.js';

export function planTicketTypeChanges(
  current: TicketType[],
  requested: UpdateTicketTypeDto[],
) {
  const currentIds = new Set(current.map(({ id }) => id));
  const kept = new Set<string>();
  for (const { id, quantity } of requested) {
    if (!id) {
      if (quantity === undefined) {
        throw new BadRequestException('A new ticket type needs a quantity');
      }
      continue;
    }
    if (!currentIds.has(id) || kept.has(id)) {
      throw new BadRequestException('Unknown or repeated ticket type id');
    }
    if (quantity !== undefined) {
      throw new BadRequestException(
        'The quantity of an existing ticket type cannot be changed here',
      );
    }
    kept.add(id);
  }
  return { removedIds: [...currentIds].filter((id) => !kept.has(id)) };
}
