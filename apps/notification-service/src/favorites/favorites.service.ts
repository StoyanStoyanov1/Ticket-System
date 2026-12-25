import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FavoriteCategory } from './favorite-category.entity.js';

export const MAX_FAVORITE_CATEGORIES = 50;

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(FavoriteCategory)
    private readonly favorites: Repository<FavoriteCategory>,
  ) {}

  async list(userId: string) {
    const found = await this.favorites.find({
      where: { userId },
      order: { createdAt: 'ASC', categoryId: 'ASC' },
    });
    return { categoryIds: found.map(({ categoryId }) => categoryId) };
  }

  add(userId: string, categoryId: string) {
    return this.favorites.manager.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [userId],
      );
      const favorites = manager.getRepository(FavoriteCategory);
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
    await this.favorites.delete({ userId, categoryId });
  }
}
