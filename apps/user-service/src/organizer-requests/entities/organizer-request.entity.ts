import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export enum OrganizerRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('organizer_requests')
@Check(
  'organizer_requests_status_check',
  `status IN ('PENDING', 'APPROVED', 'REJECTED')`,
)
@Index('uq_organizer_requests_pending_user', ['userId'], {
  unique: true,
  where: `status = 'PENDING'`,
})
@Index('idx_organizer_requests_status_created_at', ['status', 'createdAt'])
export class OrganizerRequest {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Index('idx_organizer_requests_user_id')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'organizer_requests_user_id_fkey',
  })
  user: Relation<User>;

  @Column({ name: 'organization_name', type: 'varchar', length: 200 })
  organizationName: string;

  @Column({ type: 'varchar', length: 13 })
  eik: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'varchar', length: 1000 })
  description: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: OrganizerRequestStatus.PENDING,
  })
  status: OrganizerRequestStatus;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({
    name: 'reviewed_by',
    foreignKeyConstraintName: 'organizer_requests_reviewed_by_fkey',
  })
  reviewer: Relation<User> | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({
    name: 'reject_reason',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  rejectReason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
