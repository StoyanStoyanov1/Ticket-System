import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import {
  AddOutboxCorrelationId1798200000000,
  CreateOutboxMessages1798070000000,
  OutboxRelayModule,
} from '@app/messaging';
import { AuthModule } from './auth/auth.module.js';
import { CreateUsersAndRefreshTokens1798019000000 } from './migrations/1798019000000-create-users-and-refresh-tokens.js';
import { CreateOrganizerRequests1798026000000 } from './migrations/1798026000000-create-organizer-requests.js';
import { SeedAdmin1798026000001 } from './migrations/1798026000001-seed-admin.js';
import { AddPrimaryAdmin1798210000000 } from './migrations/1798210000000-add-primary-admin.js';
import { OrganizerRequestsModule } from './organizer-requests/organizer-requests.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    DatabaseModule.forService('USER_DB_URL', [
      CreateUsersAndRefreshTokens1798019000000,
      CreateOrganizerRequests1798026000000,
      SeedAdmin1798026000001,
      CreateOutboxMessages1798070000000,
      AddOutboxCorrelationId1798200000000,
      AddPrimaryAdmin1798210000000,
    ]),
    UsersModule,
    AuthModule,
    OrganizerRequestsModule,
    OutboxRelayModule,
  ],
})
export class UserServiceModule {}
