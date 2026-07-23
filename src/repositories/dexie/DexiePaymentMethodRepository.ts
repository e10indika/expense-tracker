import type { AppDatabase } from '@/storage/db';
import type { ID } from '@/models/common';
import type {
  CreatePaymentMethod,
  PaymentMethod,
  UpdatePaymentMethod,
} from '@/models/paymentMethod';
import type { PaymentMethodRepository } from '../PaymentMethodRepository';
import { newId } from '@/utils/id';
import { DuplicateError, NotFoundError } from '@/utils/errors';

export class DexiePaymentMethodRepository implements PaymentMethodRepository {
  private readonly db: AppDatabase;

  constructor(database: AppDatabase) {
    this.db = database;
  }

  getAll(): Promise<PaymentMethod[]> {
    return this.db.paymentMethods.orderBy('sortOrder').toArray();
  }

  getById(id: ID): Promise<PaymentMethod | undefined> {
    return this.db.paymentMethods.get(id);
  }

  async existsByName(name: string, exceptId?: ID): Promise<boolean> {
    const nameLower = name.trim().toLowerCase();
    const match = await this.db.paymentMethods.where('nameLower').equals(nameLower).first();
    if (!match) return false;
    return exceptId === undefined ? true : match.id !== exceptId;
  }

  async create(input: CreatePaymentMethod): Promise<PaymentMethod> {
    return this.db.transaction('rw', this.db.paymentMethods, async () => {
      const name = input.name.trim();
      if (await this.existsByName(name)) {
        throw new DuplicateError(`Payment method "${name}" already exists`);
      }
      const now = Date.now();
      const entity: PaymentMethod = {
        id: newId(),
        name,
        nameLower: name.toLowerCase(),
        icon: input.icon,
        color: input.color,
        isDefault: false,
        sortOrder: await this.nextSortOrder(),
        createdAt: now,
        updatedAt: now,
      };
      await this.db.paymentMethods.add(entity);
      return entity;
    });
  }

  async update(id: ID, patch: UpdatePaymentMethod): Promise<PaymentMethod> {
    return this.db.transaction('rw', this.db.paymentMethods, async () => {
      const existing = await this.db.paymentMethods.get(id);
      if (!existing) throw new NotFoundError(`Payment method ${id} not found`);
      const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
      if (patch.name !== undefined && (await this.existsByName(nextName, id))) {
        throw new DuplicateError(`Payment method "${nextName}" already exists`);
      }
      const updated: PaymentMethod = {
        ...existing,
        name: nextName,
        nameLower: nextName.toLowerCase(),
        icon: patch.icon ?? existing.icon,
        color: patch.color !== undefined ? patch.color : existing.color,
        updatedAt: Date.now(),
      };
      await this.db.paymentMethods.put(updated);
      return updated;
    });
  }

  async delete(id: ID): Promise<void> {
    await this.db.paymentMethods.delete(id);
  }

  async bulkCreate(inputs: CreatePaymentMethod[]): Promise<PaymentMethod[]> {
    return this.db.transaction('rw', this.db.paymentMethods, async () => {
      const created: PaymentMethod[] = [];
      for (const input of inputs) {
        created.push(await this.create(input));
      }
      return created;
    });
  }

  count(): Promise<number> {
    return this.db.paymentMethods.count();
  }

  async clear(): Promise<void> {
    await this.db.paymentMethods.clear();
  }

  async search(term: string): Promise<PaymentMethod[]> {
    const t = term.trim().toLowerCase();
    const all = await this.db.paymentMethods.orderBy('sortOrder').toArray();
    if (t.length === 0) return all;
    return all.filter((p) => p.nameLower.includes(t));
  }

  private async nextSortOrder(): Promise<number> {
    const last = await this.db.paymentMethods.orderBy('sortOrder').last();
    return last ? last.sortOrder + 1 : 0;
  }
}
