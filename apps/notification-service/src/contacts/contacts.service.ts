import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { UserData } from '@app/contracts';
import { Repository } from 'typeorm';
import { Contact } from './contact.entity.js';

@Injectable()
export class ContactsService {
  constructor(
    @InjectRepository(Contact)
    private readonly contacts: Repository<Contact>,
  ) {}

  async save({ userId, email, name }: UserData, occurredAt: Date) {
    await this.contacts.query(
      `INSERT INTO contacts (user_id, email, name, updated_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE
       SET email = excluded.email,
           name = excluded.name,
           updated_at = excluded.updated_at
       WHERE contacts.updated_at < excluded.updated_at`,
      [userId, email, name, occurredAt],
    );
  }
}
