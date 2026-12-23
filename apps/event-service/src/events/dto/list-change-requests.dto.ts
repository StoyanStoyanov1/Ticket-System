import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ChangeRequestStatus } from '../entities/event-change-request.entity.js';

export class ListChangeRequestsDto {
  @IsOptional()
  @IsEnum(ChangeRequestStatus)
  status: ChangeRequestStatus = ChangeRequestStatus.PENDING;

  @IsOptional()
  @IsString()
  cursor?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
