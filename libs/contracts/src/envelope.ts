export interface EventEnvelope<T> {
  messageId: string;
  occurredAt: string;
  correlationId?: string;
  data: T;
}
