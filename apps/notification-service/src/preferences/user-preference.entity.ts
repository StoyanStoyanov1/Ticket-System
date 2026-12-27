import { CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('user_preferences')
export class UserPreference {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
    primaryKeyConstraintName: 'user_preferences_pkey',
  })
  userId: string;

  @Index('idx_user_preferences_category_id')
  @PrimaryColumn({
    name: 'category_id',
    type: 'uuid',
    primaryKeyConstraintName: 'user_preferences_pkey',
  })
  categoryId: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;
}
