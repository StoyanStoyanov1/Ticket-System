import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { MessageData } from '@app/contracts';
import { OutboxMessage } from './outbox-message.entity.js';

@Injectable()
export class OutboxService {
  async add<T extends keyof MessageData>(
    manager: EntityManager,
    topic: T,
    messageKey: string,
    data: MessageData[T],
  ) {
    await manager.insert(OutboxMessage, { topic, messageKey, payload: data });
  }
}
