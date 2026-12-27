import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, LessThan } from 'typeorm';
import { EventPublisher } from './event-publisher.js';
import { OutboxMessage } from './outbox-message.entity.js';

const INTERVAL_MS = 1000;
const BATCH_SIZE = 100;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class OutboxRelayService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(OutboxRelayService.name);
  private timer?: NodeJS.Timeout;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;
  private failing = false;
  private cleanedAt = 0;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly publisher: EventPublisher,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get('OUTBOX_RELAY_ENABLED') !== 'false') {
      this.schedule();
    }
  }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  publishPending() {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager
        .createQueryBuilder(OutboxMessage, 'message')
        .where('message.publishedAt IS NULL')
        .orderBy('message.createdAt', 'ASC')
        .addOrderBy('message.id', 'ASC')
        .limit(BATCH_SIZE)
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getMany();
      if (!rows.length) {
        return 0;
      }
      await this.publisher.publish(
        rows.map((row) => ({
          topic: row.topic,
          key: row.messageKey,
          envelope: {
            messageId: row.id,
            occurredAt: row.createdAt.toISOString(),
            ...(row.correlationId && { correlationId: row.correlationId }),
            data: row.payload,
          },
        })),
      );
      await manager.update(
        OutboxMessage,
        { id: In(rows.map(({ id }) => id)) },
        { publishedAt: new Date() },
      );
      return rows.length;
    });
  }

  async removeOld() {
    await this.dataSource.manager.delete(OutboxMessage, {
      publishedAt: LessThan(new Date(Date.now() - RETENTION_MS)),
    });
  }

  private schedule() {
    this.timer = setTimeout(() => {
      this.running = this.tick().finally(() => {
        if (!this.stopped) {
          this.schedule();
        }
      });
    }, INTERVAL_MS);
  }

  private async tick() {
    try {
      await this.publishPending();
      if (Date.now() - this.cleanedAt >= CLEANUP_INTERVAL_MS) {
        await this.removeOld();
        this.cleanedAt = Date.now();
      }
      if (this.failing) {
        this.failing = false;
        this.logger.log('Outbox messages are being published again');
      }
    } catch (error) {
      if (!this.failing) {
        this.failing = true;
        this.logger.warn(
          `Outbox messages are not being published: ${(error as Error).message}`,
        );
      }
    }
  }
}
