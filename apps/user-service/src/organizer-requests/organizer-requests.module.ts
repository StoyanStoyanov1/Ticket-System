import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthModule } from '@app/auth';
import { UsersModule } from '../users/users.module.js';
import { OrganizerRequest } from './organizer-request.entity.js';
import { OrganizerRequestsController } from './organizer-requests.controller.js';
import { OrganizerRequestsService } from './organizer-requests.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([OrganizerRequest]), UsersModule, JwtAuthModule],
  controllers: [OrganizerRequestsController],
  providers: [OrganizerRequestsService],
})
export class OrganizerRequestsModule {}
