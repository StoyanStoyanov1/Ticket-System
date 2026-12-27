import { Module } from '@nestjs/common';
import { RedisCacheService } from './redis-cache.service.js';
import { RedisHealthService } from './redis-health.service.js';

@Module({
  providers: [RedisCacheService, RedisHealthService],
  exports: [RedisCacheService],
})
export class RedisCacheModule {}
