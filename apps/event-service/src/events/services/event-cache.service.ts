import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisCacheService } from '../../cache/redis-cache.service.js';

const DETAIL_TTL_SECONDS = 300;
const LIST_TTL_SECONDS = 60;
const LIST_VERSION_KEY = 'events:list:version';

const detailKey = (id: string) => `events:detail:${id.toLowerCase()}`;

const hashFilters = (filters: object) =>
  createHash('sha256')
    .update(
      JSON.stringify(
        Object.entries(filters)
          .filter(([, value]) => value !== undefined)
          .sort(([a], [b]) => a.localeCompare(b)),
      ),
    )
    .digest('hex');

@Injectable()
export class EventCacheService {
  constructor(private readonly cache: RedisCacheService) {}

  detail<T>(id: string, load: () => Promise<T>) {
    return this.cache.getOrLoad(detailKey(id), DETAIL_TTL_SECONDS, load);
  }

  async list<T>(filters: object, load: () => Promise<T>) {
    const version = await this.cache.getVersion(LIST_VERSION_KEY);
    return this.cache.getOrLoad(
      `events:list:v${version}:${hashFilters(filters)}`,
      LIST_TTL_SECONDS,
      load,
    );
  }

  async invalidate(id: string) {
    await this.cache.delete(detailKey(id));
    await this.cache.bumpVersion(LIST_VERSION_KEY);
  }
}
