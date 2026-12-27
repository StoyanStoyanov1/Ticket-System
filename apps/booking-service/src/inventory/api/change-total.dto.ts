import { IsInt, Max, Min } from 'class-validator';

export class ChangeTotalDto {
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  total: number;
}
