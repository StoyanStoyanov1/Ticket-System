import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Category } from '../../../src/categories/entities/category.entity.js';
import { CategoriesService } from '../../../src/categories/services/categories.service.js';

describe('CategoriesService', () => {
  const categories = {
    find: vi.fn(),
    findOneBy: vi.fn(),
    create: vi.fn((category) => category),
    save: vi.fn(),
  };
  const dto = { name: 'Rock', slug: 'rock', parentId: 'parent-1' };
  let service: CategoriesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: categories },
      ],
    }).compile();
    service = module.get(CategoriesService);
  });

  it('nests subcategories under their parent', async () => {
    categories.find.mockResolvedValue([
      { id: '1', name: 'Music', slug: 'music', parentId: null },
      { id: '2', name: 'Rock', slug: 'rock', parentId: '1' },
    ]);

    await expect(service.findTree()).resolves.toEqual([
      {
        id: '1',
        name: 'Music',
        slug: 'music',
        children: [{ id: '2', name: 'Rock', slug: 'rock' }],
      },
    ]);
  });

  it('does not allow a third level', async () => {
    categories.findOneBy.mockResolvedValue({ parentId: 'root' });

    await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    expect(categories.save).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing parent', async () => {
    categories.findOneBy.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toThrow(NotFoundException);
  });
});
