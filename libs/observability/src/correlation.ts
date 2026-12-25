import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage<string>();

export const currentCorrelationId = () => storage.getStore();

export const runWithCorrelationId = <T>(correlationId: string, work: () => T) =>
  storage.run(correlationId, work);
