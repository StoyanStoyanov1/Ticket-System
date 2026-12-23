import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Role, User } from '../../users/entities/user.entity.js';
import { CreateOrganizerRequestDto } from '../dto/create-organizer-request.dto.js';
import { OrganizerRequest } from '../entities/organizer-request.entity.js';

@Injectable()
export class OrganizerRequestsService {
  constructor(
    @InjectRepository(OrganizerRequest)
    private readonly requests: Repository<OrganizerRequest>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async create(userId: string, dto: CreateOrganizerRequestDto) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) {
      throw new UnauthorizedException();
    }
    if (user.role !== Role.USER) {
      throw new ForbiddenException('You are already an organizer or an admin');
    }
    const { organizationName, eik, phone, description } = dto;
    const newRequest = this.requests.create({
      userId,
      organizationName,
      eik,
      phone,
      description,
    });
    try {
      return this.toResponse(await this.requests.save(newRequest));
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException('You already have a pending request');
      }
      throw error;
    }
  }

  async findOwn(userId: string) {
    const requests = await this.requests.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return requests.map((request) => this.toResponse(request));
  }

  private toResponse(request: OrganizerRequest) {
    const { id, organizationName, eik, phone, description, status, createdAt } =
      request;
    const rejectReason = request.rejectReason ?? null;
    return {
      id,
      organizationName,
      eik,
      phone,
      description,
      status,
      rejectReason,
      createdAt,
    };
  }
}
