import { ArrayMaxSize, IsArray, IsUUID } from 'class-validator';
import { MAX_FAVORITE_CATEGORIES } from './preferences.service.js';

export class ReplacePreferencesDto {
  @IsArray()
  @ArrayMaxSize(MAX_FAVORITE_CATEGORIES)
  @IsUUID(undefined, { each: true })
  categoryIds: string[];
}
