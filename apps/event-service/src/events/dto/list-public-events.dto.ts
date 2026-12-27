import { Type } from 'class-transformer';
import {
  IsISO8601,
  IsNumber,
  IsOptional,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import { CursorPageDto } from './cursor-page.dto.js';

const WITH_TIME_ZONE = /T.+(Z|[+-]\d{2}:\d{2})$/;

export class ListPublicEventsDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsUUID()
  countryId?: string;

  @IsOptional()
  @IsUUID()
  cityId?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(WITH_TIME_ZONE, {
    message: 'from must include a time and a time zone',
  })
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(WITH_TIME_ZONE, {
    message: 'to must include a time and a time zone',
  })
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxPrice?: number;
}
