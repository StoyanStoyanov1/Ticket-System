import type { EntityManager } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { TOPICS } from '@app/contracts';
import { OutboxMessage } from '../../src/outbox-message.entity.js';
import { OutboxService } from '../../src/outbox.service.js';

describe('OutboxService', () => {
  it('stores the message with the given transaction manager', async () => {
    const manager = { insert: vi.fn() };
    const data = { userId: 'user-1', email: 'a@b.com', name: 'Ann' };

    await new OutboxService().add(
      manager as unknown as EntityManager,
      TOPICS.userRegistered,
      'user-1',
      data,
    );

    expect(manager.insert).toHaveBeenCalledWith(OutboxMessage, {
      topic: 'user-registered',
      messageKey: 'user-1',
      payload: data,
    });
  });
});
