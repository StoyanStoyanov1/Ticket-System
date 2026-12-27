import { Injectable, OnModuleInit } from '@nestjs/common';
import { HealthRegistry } from '@app/observability';
import { RedisCacheService } from './redis-cache.service.js';

@Injectable()
export class RedisHealthService implements OnModuleInit {
  constructor(
    private readonly cache: RedisCacheService,
    private readonly health: HealthRegistry,
  ) {}

  onModuleInit() {
    this.health.register('redis', () => this.cache.ping());
  }
}
