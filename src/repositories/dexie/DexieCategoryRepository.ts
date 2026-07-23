import type { AppDatabase } from '@/storage/db';
import type { ID } from '@/models/common';
import type { Category, CreateCategory, UpdateCategory } from '@/models/category';
import type { CategoryRepository } from '../CategoryRepository';
import { newId } from '@/utils/id';
import { DuplicateError, NotFoundError } from '@/utils/errors';

export class DexieCategoryRepository implements CategoryRepository {
  private readonly db: AppDatabase;

  constructor(database: AppDatabase) {
    this.db = database;
  }

  getAll(): Promise<Category[]> {
    return this.db.categories.orderBy('sortOrder').toArray();
  }

  getById(id: ID): Promise<Category | undefined> {
    return this.db.categories.get(id);
  }

  async existsByName(name: string, exceptId?: ID): Promise<boolean> {
    const nameLower = name.trim().toLowerCase();
    const match = await this.db.categories.where('nameLower').equals(nameLower).first();
    if (!match) return false;
    return exceptId === undefined ? true : match.id !== exceptId;
  }

  async create(input: CreateCategory): Promise<Category> {
    return this.db.transaction('rw', this.db.categories, async () => {
      const name = input.name.trim();
      if (await this.existsByName(name)) {
        throw new DuplicateError(`Category "${name}" already exists`);
      }
      const now = Date.now();
      const entity: Category = {
        id: newId(),
        name,
        nameLower: name.toLowerCase(),
        color: input.color,
        icon: input.icon,
        isDefault: false,
        sortOrder: await this.nextSortOrder(),
        createdAt: now,
        updatedAt: now,
      };
      await this.db.categories.add(entity);
      return entity;
    });
  }

  async update(id: ID, patch: UpdateCategory): Promise<Category> {
    return this.db.transaction('rw', this.db.categories, async () => {
      const existing = await this.db.categories.get(id);
      if (!existing) throw new NotFoundError(`Category ${id} not found`);
      const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
      if (patch.name !== undefined && (await this.existsByName(nextName, id))) {
        throw new DuplicateError(`Category "${nextName}" already exists`);
      }
      const updated: Category = {
        ...existing,
        name: nextName,
        nameLower: nextName.toLowerCase(),
        color: patch.color ?? existing.color,
        icon: patch.icon ?? existing.icon,
        updatedAt: Date.now(),
      };
      await this.db.categories.put(updated);
      return updated;
    });
  }

  async delete(id: ID): Promise<void> {
    await this.db.categories.delete(id);
  }

  async bulkCreate(inputs: CreateCategory[]): Promise<Category[]> {
    return this.db.transaction('rw', this.db.categories, async () => {
      const created: Category[] = [];
      for (const input of inputs) {
        created.push(await this.create(input));
      }
      return created;
    });
  }

  count(): Promise<number> {
    return this.db.categories.count();
  }

  async clear(): Promise<void> {
    await this.db.categories.clear();
  }

  async search(term: string): Promise<Category[]> {
    const t = term.trim().toLowerCase();
    const all = await this.db.categories.orderBy('sortOrder').toArray();
    if (t.length === 0) return all;
    return all.filter((c) => c.nameLower.includes(t));
  }

  private async nextSortOrder(): Promise<number> {
    const last = await this.db.categories.orderBy('sortOrder').last();
    return last ? last.sortOrder + 1 : 0;
  }
}
