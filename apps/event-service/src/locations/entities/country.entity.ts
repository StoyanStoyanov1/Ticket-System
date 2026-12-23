import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('countries')
@Index('uq_countries_name', { synchronize: false })
export class Country {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;
}
