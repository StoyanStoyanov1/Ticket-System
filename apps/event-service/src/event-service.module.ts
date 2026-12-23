import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';

@Module({
  imports: [DatabaseModule.forService('EVENT_DB_URL')],
})
export class EventServiceModule {}
