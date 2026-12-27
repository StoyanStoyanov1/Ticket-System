import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contact } from './contact.entity.js';
import { ContactsService } from './contacts.service.js';
import { UserConsumer } from './user.consumer.js';

@Module({
  imports: [TypeOrmModule.forFeature([Contact])],
  providers: [ContactsService, UserConsumer],
  exports: [ContactsService],
})
export class ContactsModule {}
