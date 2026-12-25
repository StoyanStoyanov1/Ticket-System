import { CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('favorite_categories')
export class FavoriteCategory {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
    primaryKeyConstraintName: 'favorite_categories_pkey',
  })
  userId: string;

  @Index('idx_favorite_categories_category_id')
  @PrimaryColumn({
    name: 'category_id',
    type: 'uuid',
    primaryKeyConstraintName: 'favorite_categories_pkey',
  })
  categoryId: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;
}
