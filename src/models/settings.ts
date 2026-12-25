import { z } from 'zod';
import type { ID } from './common';
import { SETTINGS_ID } from '../constants/app';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AppSettings {
  id: string;
  themeMode: ThemeMode;
  currency: string;
  decimalPrecision: number;
  defaultCategoryId: ID | null;
  defaultPaymentMethodId: ID | null;
  dateFormat: string;
  // Admin override: when true, every aggregate (Analytics, Dashboard, Item Grid)
  // counts expenses flagged `excludeFromAnalysis` as if they weren't skipped.
  // The per-expense flag itself is untouched, so turning this off restores the
  // normal skip behaviour immediately.
  includeExcludedInAnalysis: boolean;
  updatedAt: number;
}

export const settingsInputSchema = z.object({
  themeMode: z.enum(['light', 'dark', 'system']),
  currency: z.string().min(1),
  decimalPrecision: z.number().int().min(0).max(3),
  defaultCategoryId: z.string().nullable(),
  defaultPaymentMethodId: z.string().nullable(),
  dateFormat: z.string().min(1),
  includeExcludedInAnalysis: z.boolean(),
});

export type SettingsInput = z.infer<typeof settingsInputSchema>;

export const DEFAULT_SETTINGS: Omit<AppSettings, 'updatedAt'> = {
  id: SETTINGS_ID,
  themeMode: 'system',
  currency: 'USD',
  decimalPrecision: 2,
  defaultCategoryId: null,
  defaultPaymentMethodId: null,
  dateFormat: 'yyyy-MM-dd',
  includeExcludedInAnalysis: false,
};
