import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { OutboxModule } from '@app/messaging';
import { AdminOrganizerRequestsController } from './controllers/admin-organizer-requests.controller.js';
import { AdminOrganizerRequestsService } from './services/admin-organizer-requests.service.js';
import { UsersModule } from '../users/users.module.js';
import { OrganizerRequest } from './entities/organizer-request.entity.js';
import { OrganizerRequestsController } from './controllers/organizer-requests.controller.js';
import { OrganizerRequestsService } from './services/organizer-requests.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrganizerRequest]),
    UsersModule,
    JwtAuthModule,
    OutboxModule,
  ],
  controllers: [OrganizerRequestsController, AdminOrganizerRequestsController],
  providers: [OrganizerRequestsService, AdminOrganizerRequestsService],
})
export class OrganizerRequestsModule {}
