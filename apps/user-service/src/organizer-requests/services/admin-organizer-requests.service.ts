import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TOPICS } from '@app/contracts';
import { OutboxService } from '@app/messaging';
import { EntityManager, Repository } from 'typeorm';
import { Role, User } from '../../users/entities/user.entity.js';
import { ListOrganizerRequestsDto } from '../dto/list-organizer-requests.dto.js';
import {
  OrganizerRequest,
  OrganizerRequestStatus,
} from '../entities/organizer-request.entity.js';

type Review = Pick<OrganizerRequest, 'status' | 'reviewedBy'> &
  Partial<Pick<OrganizerRequest, 'rejectReason'>>;

@Injectable()
export class AdminOrganizerRequestsService {
  constructor(
    @InjectRepository(OrganizerRequest)
    private readonly requests: Repository<OrganizerRequest>,
    private readonly outbox: OutboxService,
  ) {}

  async list({ status, page, limit }: ListOrganizerRequestsDto) {
    const [items, total] = await this.requests.findAndCount({
      where: status ? { status } : {},
      order: { createdAt: 'ASC', id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items, page, limit, total };
  }

  approve(id: string, adminId: string) {
    return this.requests.manager.transaction(async (manager) => {
      const request = await this.review(manager, id, {
        status: OrganizerRequestStatus.APPROVED,
        reviewedBy: adminId,
      });
      await manager.update(
        User,
        { id: request.userId, role: Role.USER },
        { role: Role.ORGANIZER },
      );
      await this.notify(manager, request.userId, 'APPROVED', null);
      return request;
    });
  }

  reject(id: string, adminId: string, reason: string) {
    return this.requests.manager.transaction(async (manager) => {
      const request = await this.review(manager, id, {
        status: OrganizerRequestStatus.REJECTED,
        reviewedBy: adminId,
        rejectReason: reason,
      });
      await this.notify(manager, request.userId, 'REJECTED', reason);
      return request;
    });
  }

  private notify(
    manager: EntityManager,
    userId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason: string | null,
  ) {
    return this.outbox.add(manager, TOPICS.organizerRequestReviewed, userId, {
      userId,
      decision,
      reason,
    });
  }

  private async review(manager: EntityManager, id: string, review: Review) {
    const { affected } = await manager.update(
      OrganizerRequest,
      { id, status: OrganizerRequestStatus.PENDING },
      { ...review, reviewedAt: new Date() },
    );
    const request = await manager.findOneBy(OrganizerRequest, { id });
    if (!request) {
      throw new NotFoundException('Organizer request not found');
    }
    if (!affected) {
      throw new ConflictException('Organizer request is already reviewed');
    }
    return request;
  }
}
