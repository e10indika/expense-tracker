import type { ID } from '@/models/common';

export interface CrudRepository<T, TCreate, TUpdate> {
  getAll(): Promise<T[]>;
  getById(id: ID): Promise<T | undefined>;
  create(input: TCreate): Promise<T>;
  update(id: ID, patch: TUpdate): Promise<T>;
  delete(id: ID): Promise<void>;
  bulkCreate(inputs: TCreate[]): Promise<T[]>;
  count(): Promise<number>;
  clear(): Promise<void>;
}
