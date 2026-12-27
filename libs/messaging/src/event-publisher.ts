import type { EventEnvelope } from '@app/contracts';

export interface OutgoingMessage {
  topic: string;
  key: string;
  envelope: EventEnvelope<object>;
}

export abstract class EventPublisher {
  abstract publish(messages: OutgoingMessage[]): Promise<void>;
}
