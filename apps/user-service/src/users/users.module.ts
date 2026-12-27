import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { AdminUsersController } from './controllers/admin-users.controller.js';
import { AdminUsersService } from './services/admin-users.service.js';
import { User } from './entities/user.entity.js';
import { UsersController } from './controllers/users.controller.js';
import { UsersService } from './services/users.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User]), JwtAuthModule],
  controllers: [UsersController, AdminUsersController],
  providers: [UsersService, AdminUsersService],
  exports: [TypeOrmModule],
})
export class UsersModule {}
