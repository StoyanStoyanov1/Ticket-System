import { IsEnum, IsOptional } from 'class-validator';
import { CityStatus } from '../entities/city.entity.js';

export class ListCitiesDto {
  @IsOptional()
  @IsEnum(CityStatus)
  status?: CityStatus;
}
