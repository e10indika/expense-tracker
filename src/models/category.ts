import { z } from 'zod';
import type { BaseEntity } from './common';

export interface Category extends BaseEntity {
  name: string;
  nameLower: string;
  color: string;
  icon: string;
  isDefault: boolean;
  sortOrder: number;
}

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#([0-9a-fA-F]{6})$/),
  icon: z.string().min(1),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type CreateCategory = CategoryInput;
export type UpdateCategory = Partial<CategoryInput>;
