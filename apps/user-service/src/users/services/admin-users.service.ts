import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role, User } from '../entities/user.entity.js';

@Injectable()
export class AdminUsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async removeOrganizerRole(id: string): Promise<void> {
    const { affected } = await this.users.update(
      { id, role: Role.ORGANIZER },
      { role: Role.USER },
    );
    if (affected) {
      return;
    }
    if (!(await this.users.existsBy({ id }))) {
      throw new NotFoundException('User not found');
    }
    throw new ConflictException('User is not an organizer');
  }
}
