import { Injectable, OnModuleInit } from '@nestjs/common';
import { TOPICS, type MessageData } from '@app/contracts';
import { KafkaConsumerService } from '@app/messaging';
import { NotificationsService } from './notifications.service.js';

@Injectable()
export class NotificationConsumer implements OnModuleInit {
  constructor(
    private readonly consumer: KafkaConsumerService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.listen(TOPICS.ticketBooked, ({ userId }) => userId);
    this.listen(TOPICS.ticketCancelled, ({ userId }) => userId);
    this.listen(TOPICS.eventReviewed, ({ organizerId }) => organizerId);
    this.listen(TOPICS.organizerRequestReviewed, ({ userId }) => userId);
    this.consumer.register(TOPICS.eventCreated, (data, { messageId }) =>
      this.notifications.addForFollowers(data, messageId),
    );
  }

  private listen<T extends keyof MessageData>(
    topic: T,
    recipient: (data: MessageData[T]) => string,
  ) {
    this.consumer.register(topic, (data, { messageId }) =>
      this.notifications.add({
        userId: recipient(data),
        sourceMessageId: messageId,
        type: topic,
        payload: data,
      }),
    );
  }
}
