import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { runWithCorrelationId } from '@app/observability';
import {
  Notification,
  NotificationStatus,
} from '../notifications/notification.entity.js';
import { renderEmail } from './email-templates.js';
import { Mailer } from './mailer.js';

const INTERVAL_MS = 5000;
const BATCH_SIZE = 50;
const RETRY_DELAYS_MS = [1, 5, 15, 60].map((minutes) => minutes * 60_000);

interface PendingNotification {
  id: string;
  type: string;
  payload: object;
  attempts: number;
  email: string;
  name: string;
  correlationId: string | null;
}

@Injectable()
export class NotificationSenderService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(NotificationSenderService.name);
  private timer?: NodeJS.Timeout;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;
  private failing = false;
  private backlog = false;

  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get('NOTIFICATION_SENDER_ENABLED') !== 'false') {
      this.schedule();
    }
  }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  sendPending() {
    return this.database.transaction(async (manager) => {
      const pending = await manager.query<PendingNotification[]>(
        `SELECT n.id, n.type, n.payload, n.attempts, c.email, c.name,
           n.correlation_id AS "correlationId"
         FROM notifications n
         JOIN contacts c ON c.user_id = n.user_id
         WHERE n.status = 'PENDING' AND n.next_attempt_at <= now()
         ORDER BY n.priority, n.next_attempt_at
         LIMIT $1
         FOR UPDATE OF n SKIP LOCKED`,
        [BATCH_SIZE],
      );
      let sent = 0;
      for (const notification of pending) {
        const result = await runWithCorrelationId(
          notification.correlationId ?? notification.id,
          () => this.deliver(notification),
        );
        if (result.status === NotificationStatus.SENT) {
          sent++;
        }
        await manager.update(Notification, { id: notification.id }, result);
      }
      this.backlog = pending.length === BATCH_SIZE && sent > 0;
      return pending.length;
    });
  }

  private async deliver({
    id,
    type,
    payload,
    attempts,
    email,
    name,
  }: PendingNotification) {
    const attempt = attempts + 1;
    try {
      await this.mailer.send({
        to: email,
        ...renderEmail(type, payload, name),
      });
      this.logger.log(`Email sent for notification ${id} (${type})`);
      return {
        status: NotificationStatus.SENT,
        attempts: attempt,
        sentAt: new Date(),
      };
    } catch (error) {
      const delay = RETRY_DELAYS_MS[attempts];
      this.logger.warn(
        `Notification ${id} was not sent (attempt ${attempt}): ${(error as Error).message}`,
      );
      return delay === undefined
        ? { status: NotificationStatus.FAILED, attempts: attempt }
        : { attempts: attempt, nextAttemptAt: new Date(Date.now() + delay) };
    }
  }

  private schedule() {
    this.timer = setTimeout(
      () => {
        this.running = this.tick().finally(() => {
          if (!this.stopped) {
            this.schedule();
          }
        });
      },
      this.backlog ? 0 : INTERVAL_MS,
    );
  }

  private async tick() {
    try {
      await this.sendPending();
      this.failing = false;
    } catch (error) {
      this.backlog = false;
      if (!this.failing) {
        this.failing = true;
        this.logger.warn(
          `Notifications are not being sent: ${(error as Error).message}`,
        );
      }
    }
  }
}
