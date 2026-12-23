import {
  Check,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
  VersionColumn,
  type Relation,
} from 'typeorm';
import { Category } from '../../categories/entities/category.entity.js';
import { Address } from '../../locations/entities/address.entity.js';
import { TicketType } from './ticket-type.entity.js';

export enum ReviewStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('events')
@Check(
  'events_review_status_check',
  `review_status IN ('PENDING', 'APPROVED', 'REJECTED')`,
)
@Index('idx_events_review_queue', { synchronize: false })
@Index('idx_events_public', { synchronize: false })
export class Event {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Index('idx_events_organizer_id')
  @Column({ name: 'organizer_id', type: 'uuid' })
  organizerId: string;

  @Index('idx_events_category_id')
  @Column({ name: 'category_id', type: 'uuid' })
  categoryId: string;

  @ManyToOne(() => Category)
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'events_category_id_fkey',
  })
  category: Relation<Category>;

  @Index('idx_events_address_id')
  @Column({ name: 'address_id', type: 'uuid' })
  addressId: string;

  @ManyToOne(() => Address)
  @JoinColumn({
    name: 'address_id',
    foreignKeyConstraintName: 'events_address_id_fkey',
  })
  address: Relation<Address>;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({
    name: 'review_status',
    type: 'varchar',
    length: 20,
    default: ReviewStatus.PENDING,
  })
  reviewStatus: ReviewStatus;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reject_reason', type: 'text', nullable: true })
  rejectReason: string | null;

  @Column({ name: 'removed_reason', type: 'text', nullable: true })
  removedReason: string | null;

  @VersionColumn()
  version: number;

  @OneToMany(() => TicketType, (ticketType) => ticketType.event, {
    cascade: ['insert'],
  })
  ticketTypes: Relation<TicketType[]>;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    precision: 3,
  })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
