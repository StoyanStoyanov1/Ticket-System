export interface EventEnvelope<T> {
  messageId: string;
  occurredAt: string;
  data: T;
}
