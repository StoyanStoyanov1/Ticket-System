import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { AdminOrganizerRequestsController } from './admin-organizer-requests.controller.js';
import { AdminOrganizerRequestsService } from './admin-organizer-requests.service.js';
import { UsersModule } from '../users/users.module.js';
import { OrganizerRequest } from './organizer-request.entity.js';
import { OrganizerRequestsController } from './organizer-requests.controller.js';
import { OrganizerRequestsService } from './organizer-requests.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([OrganizerRequest]), UsersModule, JwtAuthModule],
  controllers: [OrganizerRequestsController, AdminOrganizerRequestsController],
  providers: [OrganizerRequestsService, AdminOrganizerRequestsService],
})
export class OrganizerRequestsModule {}
