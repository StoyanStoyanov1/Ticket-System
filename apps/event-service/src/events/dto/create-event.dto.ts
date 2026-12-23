import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { trim } from '../../common/trim.js';
import { AddressDto } from './address.dto.js';
import { TicketTypeDto } from './ticket-type.dto.js';

export class CreateEventDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description: string;

  @IsISO8601({ strict: true })
  @Matches(/T.+(Z|[+-]\d{2}:\d{2})$/, {
    message: 'startsAt must include a time and a time zone',
  })
  startsAt: string;

  @IsUUID()
  categoryId: string;

  @IsObject()
  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @ArrayUnique(
    (ticketType: TicketTypeDto) => ticketType?.name?.toLowerCase?.(),
    {
      message: 'ticket type names must be unique',
    },
  )
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TicketTypeDto)
  ticketTypes: TicketTypeDto[];
}
