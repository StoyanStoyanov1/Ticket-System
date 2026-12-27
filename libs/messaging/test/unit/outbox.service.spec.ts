import type { EntityManager } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { TOPICS } from '@app/contracts';
import { runWithCorrelationId } from '@app/observability';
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

  it('stores the correlation id of the current request', async () => {
    const manager = { insert: vi.fn() };

    await runWithCorrelationId('abc-12345', () =>
      new OutboxService().add(
        manager as unknown as EntityManager,
        TOPICS.userRegistered,
        'user-1',
        { userId: 'user-1', email: 'a@b.com', name: 'Ann' },
      ),
    );

    expect(manager.insert).toHaveBeenCalledWith(
      OutboxMessage,
      expect.objectContaining({ correlationId: 'abc-12345' }),
    );
  });
});
