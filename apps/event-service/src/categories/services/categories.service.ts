import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/is-unique-violation.js';
import { Category } from '../entities/category.entity.js';
import { CreateCategoryDto } from '../dto/create-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  async findTree() {
    const all = await this.categories.find({ order: { name: 'ASC' } });
    return all
      .filter((category) => category.parentId === null)
      .map(({ id, name, slug }) => ({
        id,
        name,
        slug,
        children: all
          .filter((child) => child.parentId === id)
          .map((child) => ({
            id: child.id,
            name: child.name,
            slug: child.slug,
          })),
      }));
  }

  async create({ name, slug, parentId }: CreateCategoryDto) {
    if (parentId) {
      await this.ensureCanHaveChildren(parentId);
    }
    const newCategory = this.categories.create({
      name,
      slug,
      parentId: parentId ?? null,
    });
    try {
      return await this.categories.save(newCategory);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This slug is already taken');
      }
      throw error;
    }
  }

  async rename(id: string, name: string) {
    const category = await this.categories.findOneBy({ id });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    category.name = name;
    return this.categories.save(category);
  }

  private async ensureCanHaveChildren(parentId: string) {
    const parent = await this.categories.findOneBy({ id: parentId });
    if (!parent) {
      throw new NotFoundException('Parent category not found');
    }
    if (parent.parentId) {
      throw new BadRequestException('Categories can have only two levels');
    }
  }
}
