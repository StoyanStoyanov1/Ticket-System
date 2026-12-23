import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ReviewStatus } from '../entities/event.entity.js';

export class ListEventsDto {
  @IsOptional()
  @IsEnum(ReviewStatus)
  status: ReviewStatus = ReviewStatus.PENDING;

  @IsOptional()
  @IsString()
  cursor?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
