import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { FavoritesController } from './favorites.controller.js';
import { PreferencesController } from './preferences.controller.js';
import { PreferencesService } from './preferences.service.js';
import { UserPreference } from './user-preference.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserPreference]), JwtAuthModule],
  controllers: [FavoritesController, PreferencesController],
  providers: [PreferencesService],
})
export class PreferencesModule {}
