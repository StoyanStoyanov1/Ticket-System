import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Country } from './country.entity.js';

export enum CityStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
}

@Entity('cities')
@Check('cities_status_check', `status IN ('PENDING', 'APPROVED')`)
@Index('uq_cities_country_name', { synchronize: false })
export class City {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ name: 'country_id', type: 'uuid' })
  countryId: string;

  @ManyToOne(() => Country)
  @JoinColumn({
    name: 'country_id',
    foreignKeyConstraintName: 'cities_country_id_fkey',
  })
  country: Relation<Country>;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 20 })
  status: CityStatus;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy: string;
}
