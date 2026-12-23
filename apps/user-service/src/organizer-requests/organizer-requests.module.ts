import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizerRequest } from './organizer-request.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([OrganizerRequest])],
})
export class OrganizerRequestsModule {}
