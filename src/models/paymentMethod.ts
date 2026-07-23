import { z } from 'zod';
import type { BaseEntity } from './common';

export interface PaymentMethod extends BaseEntity {
  name: string;
  nameLower: string;
  icon: string;
  color?: string;
  isDefault: boolean;
  sortOrder: number;
}

export const paymentMethodInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  icon: z.string().min(1),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional(),
});

export type PaymentMethodInput = z.infer<typeof paymentMethodInputSchema>;
export type CreatePaymentMethod = PaymentMethodInput;
export type UpdatePaymentMethod = Partial<PaymentMethodInput>;
