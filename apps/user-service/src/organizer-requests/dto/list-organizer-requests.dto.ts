import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { OrganizerRequestStatus } from '../entities/organizer-request.entity.js';

export class ListOrganizerRequestsDto {
  @IsOptional()
  @IsEnum(OrganizerRequestStatus)
  status?: OrganizerRequestStatus;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
