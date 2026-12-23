import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';

@Module({
  imports: [DatabaseModule.forService('USER_DB_URL')],
})
export class UserServiceModule {}
