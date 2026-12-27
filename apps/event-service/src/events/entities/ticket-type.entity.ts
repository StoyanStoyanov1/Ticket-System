import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Event } from './event.entity.js';

@Entity('ticket_types')
@Unique('uq_ticket_types_event_name', ['eventId', 'name'])
@Check('ticket_types_price_check', `price >= 0`)
@Check('ticket_types_initial_quantity_check', `initial_quantity > 0`)
export class TicketType {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @ManyToOne(() => Event, (event) => event.ticketTypes)
  @JoinColumn({
    name: 'event_id',
    foreignKeyConstraintName: 'ticket_types_event_id_fkey',
  })
  event: Relation<Event>;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  price: string;

  @Column({ name: 'initial_quantity', type: 'integer' })
  initialQuantity: number;
}
