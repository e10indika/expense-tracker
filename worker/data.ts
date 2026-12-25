import { z } from 'zod';
import { categoryInputSchema } from '../src/models/category';
import { expenseInputSchema } from '../src/models/expense';
import { paymentMethodInputSchema } from '../src/models/paymentMethod';
import { DEFAULT_SETTINGS, settingsInputSchema } from '../src/models/settings';
import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '../src/constants/defaults';
import type { BackupData } from '../src/models/backup';
import type { Env } from './types';
import { HttpError } from './types';

export const idSchema = z.string().min(1).max(200);
const timestamp = z.number().int().nonnegative();
const metadata = { id: idSchema, createdAt: timestamp, updatedAt: timestamp };
export const schemas = {
  expenses: expenseInputSchema.strict().extend({ date: z.iso.date() }),
  categories: categoryInputSchema.strict(),
  'payment-methods': paymentMethodInputSchema.strict(),
};
export type Resource = keyof typeof schemas;
export const patchSchemas = {
  expenses: schemas.expenses.partial().extend({
    qty: schemas.expenses.shape.qty.nullable(),
    unit: schemas.expenses.shape.unit.nullable(),
    store: schemas.expenses.shape.store.nullable(),
    notes: schemas.expenses.shape.notes.nullable(),
  }),
  categories: schemas.categories.partial(),
  'payment-methods': schemas['payment-methods'].partial().extend({
    color: schemas['payment-methods'].shape.color.nullable(),
  }),
};
export const tables: Record<Resource, string> = {
  expenses: 'expenses',
  categories: 'categories',
  'payment-methods': 'payment_methods',
};
export const settingsSchema = settingsInputSchema.strict();
const namedMetadata = {
  ...metadata,
  nameLower: z.string(),
  isDefault: z.boolean(),
  sortOrder: z.number().int(),
};
export const snapshotSchema = z
  .object({
    version: z.literal(1),
    exportedAt: z.iso.datetime(),
    expenses: z.array(schemas.expenses.extend(metadata)),
    categories: z.array(schemas.categories.extend(namedMetadata)),
    paymentMethods: z.array(schemas['payment-methods'].extend(namedMetadata)),
    settings: settingsSchema.extend({ id: z.literal('app-settings'), updatedAt: timestamp }),
  })
  .strict()
  .superRefine((data, ctx) => {
    const categories = new Set(data.categories.map((c) => c.id));
    const payments = new Set(data.paymentMethods.map((p) => p.id));
    for (const rows of [data.categories, data.paymentMethods, data.expenses]) {
      if (new Set(rows.map((r) => r.id)).size !== rows.length)
        ctx.addIssue({ code: 'custom', message: 'Duplicate record IDs.' });
    }
    for (const rows of [data.categories, data.paymentMethods]) {
      const names = rows.map((r) => r.name.toLowerCase());
      if (
        new Set(names).size !== names.length ||
        rows.some((r) => r.nameLower !== r.name.toLowerCase())
      ) {
        ctx.addIssue({ code: 'custom', message: 'Invalid or duplicate category/payment names.' });
      }
    }
    if (
      data.expenses.some((e) => !categories.has(e.categoryId) || !payments.has(e.paymentMethodId))
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'An expense references a missing category or payment method.',
      });
    }
    if (
      (data.settings.defaultCategoryId && !categories.has(data.settings.defaultCategoryId)) ||
      (data.settings.defaultPaymentMethodId && !payments.has(data.settings.defaultPaymentMethodId))
    ) {
      ctx.addIssue({ code: 'custom', message: 'A default setting references a missing record.' });
    }
  });

export async function initialize(env: Env) {
  if (await env.DB.prepare("SELECT id FROM settings WHERE id = 'app-settings'").first()) return;
  const now = Date.now();
  const named = (rows: readonly { name: string }[], prefix: string) =>
    rows.map((r, i) => ({
      ...r,
      id: `${prefix}-${i}`,
      nameLower: r.name.toLowerCase(),
      isDefault: true,
      sortOrder: i,
      createdAt: now,
      updatedAt: now,
    }));
  await env.DB.batch([
    ...insertRows(env, 'categories', named(DEFAULT_CATEGORIES, 'default-category'), true),
    ...insertRows(env, 'payment_methods', named(DEFAULT_PAYMENT_METHODS, 'default-payment'), true),
    env.DB.prepare('INSERT OR IGNORE INTO settings(id, data) VALUES (?, ?)').bind(
      'app-settings',
      JSON.stringify({ ...DEFAULT_SETTINGS, updatedAt: now }),
    ),
  ]);
}

// Table names originate exclusively from this module's allowlist, never SQL input.
export async function readRows<T>(env: Env, table: string): Promise<T[]> {
  const result = await env.DB.prepare(`SELECT data FROM ${table} ORDER BY id`).all<{
    data: string;
  }>();
  return result.results.map((r) => JSON.parse(r.data) as T);
}

export function insertRows(env: Env, table: string, rows: { id: string }[], ignore = false) {
  const chunks: string[] = [];
  let chunk: { id: string }[] = [];
  let length = 2;
  for (const row of rows) {
    const size = new TextEncoder().encode(JSON.stringify(row)).length + 1;
    if (length + size > 64 * 1024 && chunk.length) {
      chunks.push(JSON.stringify(chunk));
      chunk = [];
      length = 2;
    }
    chunk.push(row);
    length += size;
  }
  if (chunk.length) chunks.push(JSON.stringify(chunk));
  return chunks.map((json) =>
    env.DB.prepare(
      `INSERT ${ignore ? 'OR IGNORE ' : ''}INTO ${table}(id, data) SELECT json_extract(value, '$.id'), value FROM json_each(?)`,
    ).bind(json),
  );
}

export async function snapshot(env: Env): Promise<BackupData> {
  // A batch gives a consistent view of all four tables for a restorable backup.
  const result = await env.DB.batch<{ data: string }>(
    ['expenses', 'categories', 'payment_methods', 'settings'].map((table) =>
      env.DB.prepare(`SELECT data FROM ${table} ORDER BY id`),
    ),
  );
  const rows = result.map((r) => r.results.map((row) => JSON.parse(row.data)));
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    expenses: rows[0],
    categories: rows[1],
    paymentMethods: rows[2],
    settings: rows[3][0],
  };
}

export async function restore(env: Env, input: unknown) {
  const data = snapshotSchema.parse(input);
  // D1 rolls back the entire batch if validation, FK, or uniqueness fails.
  await env.DB.batch([
    ...['expenses', 'categories', 'payment_methods', 'settings'].map((table) =>
      env.DB.prepare(`DELETE FROM ${table}`),
    ),
    ...insertRows(env, 'categories', data.categories),
    ...insertRows(env, 'payment_methods', data.paymentMethods),
    ...insertRows(env, 'expenses', data.expenses),
    ...insertRows(env, 'settings', [data.settings]),
  ]);
}

export async function jsonBody(request: Request): Promise<unknown> {
  const maxBytes = 8 * 1024 * 1024;
  if (!request.headers.get('Content-Type')?.startsWith('application/json'))
    throw new HttpError(415, 'Expected JSON.');
  if (Number(request.headers.get('Content-Length')) > maxBytes)
    throw new HttpError(413, 'Import exceeds 8 MB.');
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Expected a JSON body.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, 'Import exceeds 8 MB.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
}
