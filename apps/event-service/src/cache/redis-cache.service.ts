import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

@Injectable()
export class RedisCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private readonly pending = new Map<string, Promise<unknown>>();
  private readonly redis: Redis;
  private available = true;

  constructor(config: ConfigService) {
    this.redis = new Redis(config.get('REDIS_URL', 'redis://localhost:6379'), {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      commandTimeout: 500,
    });
    this.redis.on('ready', () => {
      this.available = true;
    });
    this.redis.on('error', (error) => {
      if (this.available) {
        this.available = false;
        this.logger.warn(`Redis is unavailable: ${error.message}`);
      }
    });
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }

  ping() {
    return this.redis.ping();
  }

  async getOrLoad<T>(
    key: string,
    ttlSeconds: number,
    load: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.redis.get(key).catch(() => null);
    if (cached) {
      return JSON.parse(cached) as T;
    }
    const running = this.pending.get(key) as Promise<T> | undefined;
    if (running) {
      return running;
    }
    const loading: Promise<T> = load()
      .then(async (value) => {
        if (this.pending.get(key) === loading) {
          await this.redis
            .set(key, JSON.stringify(value), 'EX', ttlSeconds)
            .catch(() => null);
        }
        return value;
      })
      .finally(() => {
        if (this.pending.get(key) === loading) {
          this.pending.delete(key);
        }
      });
    this.pending.set(key, loading);
    return loading;
  }

  async delete(key: string) {
    this.pending.delete(key);
    await this.redis.del(key).catch(() => null);
  }

  async getVersion(key: string) {
    return (await this.redis.get(key).catch(() => null)) ?? '0';
  }

  async bumpVersion(key: string) {
    await this.redis.incr(key).catch(() => null);
  }
}
