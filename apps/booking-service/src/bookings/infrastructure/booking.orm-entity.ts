import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import { BookingStatus } from '../domain/booking.js';

@Entity('bookings')
@Check('bookings_quantity_check', `quantity > 0`)
@Check('bookings_unit_price_check', `unit_price >= 0`)
@Check('bookings_status_check', `status IN ('CONFIRMED', 'CANCELLED')`)
@Index('uq_bookings_user_idempotency_key', ['userId', 'idempotencyKey'], {
  unique: true,
})
@Index('idx_bookings_user_created', ['userId', 'createdAt', 'id'])
@Index('idx_bookings_event_id', ['eventId'])
export class BookingOrmEntity {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @Column({ name: 'ticket_type_id', type: 'uuid' })
  ticketTypeId: string;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 10, scale: 2 })
  unitPrice: string;

  @Column({ type: 'varchar', length: 20, default: BookingStatus.CONFIRMED })
  status: BookingStatus;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason: string | null;

  @Column({ name: 'idempotency_key', type: 'uuid' })
  idempotencyKey: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;
}
