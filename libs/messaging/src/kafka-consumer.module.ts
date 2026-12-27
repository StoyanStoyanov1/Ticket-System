import { DynamicModule, Module } from '@nestjs/common';
import {
  CONSUMER_GROUP_ID,
  KafkaConsumerService,
} from './kafka-consumer.service.js';
import { KafkaHealthService } from './kafka-health.service.js';

@Module({})
export class KafkaConsumerModule {
  static forGroup(groupId: string): DynamicModule {
    return {
      module: KafkaConsumerModule,
      global: true,
      providers: [
        { provide: CONSUMER_GROUP_ID, useValue: groupId },
        KafkaConsumerService,
        KafkaHealthService,
      ],
      exports: [KafkaConsumerService],
    };
  }
}
