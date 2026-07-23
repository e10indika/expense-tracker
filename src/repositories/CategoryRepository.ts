import type { CrudRepository } from './types';
import type { ID } from '@/models/common';
import type { Category, CreateCategory, UpdateCategory } from '@/models/category';

export interface CategoryRepository extends CrudRepository<
  Category,
  CreateCategory,
  UpdateCategory
> {
  existsByName(name: string, exceptId?: ID): Promise<boolean>;
  search(term: string): Promise<Category[]>;
}
