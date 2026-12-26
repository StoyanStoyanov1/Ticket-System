import {
  ConflictException,
  ForbiddenException,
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

  async grantAdminRole(id: string, actorId: string): Promise<void> {
    await this.assertPrimaryAdmin(actorId);
    await this.changeRole(
      id,
      Role.USER,
      Role.ADMIN,
      'Only a user can become an admin',
    );
  }

  async revokeAdminRole(id: string, actorId: string): Promise<void> {
    await this.assertPrimaryAdmin(actorId);
    if (await this.users.existsBy({ id, isPrimaryAdmin: true })) {
      throw new ConflictException('The primary admin cannot be removed');
    }
    await this.changeRole(id, Role.ADMIN, Role.USER, 'User is not an admin');
  }

  removeOrganizerRole(id: string): Promise<void> {
    return this.changeRole(
      id,
      Role.ORGANIZER,
      Role.USER,
      'User is not an organizer',
    );
  }

  private async assertPrimaryAdmin(id: string): Promise<void> {
    if (!(await this.users.existsBy({ id, isPrimaryAdmin: true }))) {
      throw new ForbiddenException('Only the primary admin can manage admins');
    }
  }

  private async changeRole(
    id: string,
    from: Role,
    to: Role,
    conflict: string,
  ): Promise<void> {
    const { affected } = await this.users.update(
      { id, role: from },
      { role: to },
    );
    if (affected) {
      return;
    }
    if (!(await this.users.existsBy({ id }))) {
      throw new NotFoundException('User not found');
    }
    throw new ConflictException(conflict);
  }
}
