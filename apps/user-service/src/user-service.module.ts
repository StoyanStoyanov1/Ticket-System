import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import { AuthModule } from './auth/auth.module.js';
import { CreateUsersAndRefreshTokens1798019000000 } from './migrations/1798019000000-create-users-and-refresh-tokens.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    DatabaseModule.forService('USER_DB_URL', [CreateUsersAndRefreshTokens1798019000000]),
    UsersModule,
    AuthModule,
  ],
})
export class UserServiceModule {}
