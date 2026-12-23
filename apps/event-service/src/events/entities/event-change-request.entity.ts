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
import type { UpdateEventDto } from '../dto/update-event.dto.js';
import { Event } from './event.entity.js';

export enum ChangeRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export type EventChanges = Omit<UpdateEventDto, 'version'>;

@Entity('event_change_requests')
@Check(
  'event_change_requests_status_check',
  `status IN ('PENDING', 'APPROVED', 'REJECTED')`,
)
@Index('uq_event_change_requests_pending', { synchronize: false })
@Index('idx_event_change_requests_queue', { synchronize: false })
export class EventChangeRequest {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @ManyToOne(() => Event)
  @JoinColumn({
    name: 'event_id',
    foreignKeyConstraintName: 'event_change_requests_event_id_fkey',
  })
  event: Relation<Event>;

  @Column({ type: 'jsonb' })
  changes: EventChanges;

  @Column({
    type: 'varchar',
    length: 20,
    default: ChangeRequestStatus.PENDING,
  })
  status: ChangeRequestStatus;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ name: 'reject_reason', type: 'text', nullable: true })
  rejectReason: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    precision: 3,
  })
  createdAt: Date;
}
