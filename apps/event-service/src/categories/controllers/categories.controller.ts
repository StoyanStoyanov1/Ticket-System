import { Controller, Get } from '@nestjs/common';
import { CategoriesService } from '../services/categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  findTree() {
    return this.categories.findTree();
  }
}
