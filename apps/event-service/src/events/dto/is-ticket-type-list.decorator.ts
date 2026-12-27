import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { TicketTypeDto } from './ticket-type.dto.js';

export function IsTicketTypeList(type: new () => TicketTypeDto) {
  return applyDecorators(
    IsArray(),
    ArrayNotEmpty(),
    ArrayMaxSize(20),
    ArrayUnique(
      (ticketType: TicketTypeDto) => ticketType?.name?.toLowerCase?.(),
      { message: 'ticket type names must be unique' },
    ),
    IsObject({ each: true }),
    ValidateNested({ each: true }),
    Type(() => type),
  );
}
