import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { trim } from '../../common/trim.js';

export class CreateCategoryDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message:
      'slug may contain only lowercase Latin letters, digits and single hyphens',
  })
  @MaxLength(120)
  slug: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}
