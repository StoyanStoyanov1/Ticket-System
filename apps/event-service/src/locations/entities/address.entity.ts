import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { City } from './city.entity.js';

@Entity('addresses')
export class Address {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Index('idx_addresses_city_id')
  @Column({ name: 'city_id', type: 'uuid' })
  cityId: string;

  @ManyToOne(() => City)
  @JoinColumn({
    name: 'city_id',
    foreignKeyConstraintName: 'addresses_city_id_fkey',
  })
  city: Relation<City>;

  @Column({ type: 'varchar', length: 200 })
  street: string;

  @Column({ name: 'venue_name', type: 'varchar', length: 200 })
  venueName: string;
}
