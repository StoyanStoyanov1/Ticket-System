import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { InventoryStatus } from '../domain/ticket-inventory.js';

@Entity('ticket_inventory')
@Check('ticket_inventory_price_check', `price >= 0`)
@Check('ticket_inventory_total_check', `total >= 0`)
@Check(
  'ticket_inventory_available_check',
  `available >= 0 AND available <= total`,
)
@Check('ticket_inventory_status_check', `status IN ('OPEN', 'CLOSED')`)
export class TicketInventoryOrmEntity {
  @PrimaryColumn({ name: 'ticket_type_id', type: 'uuid' })
  ticketTypeId: string;

  @Index('idx_ticket_inventory_event_id')
  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @Column({ name: 'organizer_id', type: 'uuid' })
  organizerId: string;

  @Column({ name: 'event_title', type: 'varchar', length: 200 })
  eventTitle: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  price: string;

  @Column({ type: 'integer' })
  total: number;

  @Column({ type: 'integer' })
  available: number;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'varchar', length: 20, default: InventoryStatus.OPEN })
  status: InventoryStatus;

  @Column({ name: 'event_version', type: 'integer' })
  eventVersion: number;
}
