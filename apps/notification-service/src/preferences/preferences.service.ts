import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { UserPreference } from './user-preference.entity.js';

export const MAX_FAVORITE_CATEGORIES = 50;

@Injectable()
export class PreferencesService {
  constructor(
    @InjectRepository(UserPreference)
    private readonly preferences: Repository<UserPreference>,
  ) {}

  async list(userId: string) {
    const found = await this.preferences.find({
      where: { userId },
      order: { createdAt: 'ASC', categoryId: 'ASC' },
    });
    return { categoryIds: found.map(({ categoryId }) => categoryId) };
  }

  add(userId: string, categoryId: string) {
    return this.forUser(userId, async (manager) => {
      const favorites = manager.getRepository(UserPreference);
      if (await favorites.existsBy({ userId, categoryId })) {
        return;
      }
      if ((await favorites.countBy({ userId })) >= MAX_FAVORITE_CATEGORIES) {
        throw new ConflictException(
          `You can follow at most ${MAX_FAVORITE_CATEGORIES} categories`,
        );
      }
      await favorites.insert({ userId, categoryId });
    });
  }

  async remove(userId: string, categoryId: string) {
    await this.preferences.delete({ userId, categoryId });
  }

  async replace(userId: string, categoryIds: string[]) {
    const wanted = [...new Set(categoryIds.map((id) => id.toLowerCase()))];
    await this.forUser(userId, async (manager) => {
      const preferences = manager.getRepository(UserPreference);
      if (!wanted.length) {
        await preferences.delete({ userId });
        return;
      }
      await preferences.delete({ userId, categoryId: Not(In(wanted)) });
      await preferences
        .createQueryBuilder()
        .insert()
        .values(wanted.map((categoryId) => ({ userId, categoryId })))
        .orIgnore()
        .execute();
    });
  }

  private forUser(
    userId: string,
    work: (manager: EntityManager) => Promise<void>,
  ) {
    return this.preferences.manager.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [userId],
      );
      await work(manager);
    });
  }
}
