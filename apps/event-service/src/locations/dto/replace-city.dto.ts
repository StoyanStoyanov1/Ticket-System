import { IsUUID } from 'class-validator';

export class ReplaceCityDto {
  @IsUUID()
  targetCityId: string;
}
