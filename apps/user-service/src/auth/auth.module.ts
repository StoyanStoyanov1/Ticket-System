import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module.js';
import { RefreshToken } from './refresh-token.entity.js';

@Module({
  imports: [UsersModule, TypeOrmModule.forFeature([RefreshToken])],
})
export class AuthModule {}
