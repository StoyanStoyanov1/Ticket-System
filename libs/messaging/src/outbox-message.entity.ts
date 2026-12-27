import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity('outbox_messages')
@Index('idx_outbox_messages_unpublished', ['createdAt', 'id'], {
  where: 'published_at IS NULL',
})
export class OutboxMessage {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column({ type: 'varchar', length: 100 })
  topic: string;

  @Column({ name: 'message_key', type: 'varchar', length: 100 })
  messageKey: string;

  @Column({ type: 'jsonb' })
  payload: object;

  @Column({
    name: 'correlation_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  correlationId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt: Date | null;
}
