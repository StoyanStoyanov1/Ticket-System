import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum Role {
  USER = 'USER',
  ORGANIZER = 'ORGANIZER',
  ADMIN = 'ADMIN',
}

@Entity('users')
@Check('users_role_check', `role IN ('USER', 'ORGANIZER', 'ADMIN')`)
@Check('users_primary_admin_check', `NOT is_primary_admin OR role = 'ADMIN'`)
@Index('uq_users_primary_admin', ['isPrimaryAdmin'], {
  unique: true,
  where: 'is_primary_admin',
})
export class User {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ type: 'varchar', length: 254, unique: true })
  email: string;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    select: false,
  })
  passwordHash: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 20, default: Role.USER })
  role: Role;

  @Column({
    name: 'is_primary_admin',
    type: 'boolean',
    default: false,
    select: false,
  })
  isPrimaryAdmin: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
