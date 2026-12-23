import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async getProfile(id: string) {
    const user = await this.users.findOneBy({ id });
    if (!user) {
      throw new UnauthorizedException();
    }
    const { email, name, role, createdAt } = user;
    return { id, email, name, role, createdAt };
  }
}
