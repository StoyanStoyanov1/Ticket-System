import { Entity, PrimaryColumn } from 'typeorm';

@Entity('closed_events')
export class ClosedEventOrmEntity {
  @PrimaryColumn({ name: 'event_id', type: 'uuid' })
  eventId: string;
}
