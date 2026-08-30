# Guide: Add a "Store" field to the Add Expense view

This guide walks you through adding a new **Store** field (e.g. `Walmart`, `Publix`, `Amazon`) to
the expense form and everywhere else an expense field flows. You make every edit yourself — this
document only tells you *what* to change and gives you the exact code.

## Design decision

`Store` is modeled as an **optional free-text string** on the `Expense`, exactly like the existing
`notes` field. This is the simplest, most consistent choice because:

- The examples (Walmart, Publix, Amazon) are just names — no icon, color, or configuration needed.
- It does **not** need its own entity/repository (unlike `Category` or `Payment Method`).
- It requires **no IndexedDB migration** — Dexie stores arbitrary object properties. A schema bump
  is only needed if you later want to *index* the field for fast filtering/sorting (see the
  optional Part D).

## What you'll touch

| # | Part | File | Why |
|---|------|------|-----|
| 1 | **Required** | `src/models/expense.ts` | Add `store` to the type + validation schema |
| 2 | **Required** | `src/features/expenses/components/ExpenseFormDialog.tsx` | The Add/Edit form field itself |
| 3 | **Required** | `src/repositories/dexie/DexieExpenseRepository.ts` | Persist `store` on create (otherwise it's silently dropped) |
| 4 | Recommended | `src/features/expenses/components/ExpenseDetailsDialog.tsx` | Show `store` in the details view |
| 5 | Recommended | `src/features/expenses/pages/ExpensesPage.tsx` | Show `store` as a table column |
| 6 | Optional | `src/services/exportService.ts` | Include `store` in CSV/JSON export |
| 7 | Optional | `src/services/importService.ts` | Read `store` back from a CSV import |
| 8 | Optional | `src/models/backup.ts` | Keep `store` when restoring a JSON backup |
| 9 | Optional | `src/repositories/dexie/DexieExpenseRepository.ts` | Make search match on `store` |
| D | Optional | `src/storage/db.ts` | Index `store` (only if you need to filter/sort by it) |

> **Parts 1–3 are the minimum** to make the field appear on the form, save it, and edit it.
> Parts 4+ make the value visible/useful in the rest of the app. Do them in order.

---

## Part 1 — Model & validation (`src/models/expense.ts`) — REQUIRED

Add `store?: string` to the `Expense` interface and a matching optional rule to the Zod schema.

**Find:**

```ts
export interface Expense extends BaseEntity {
  item: string;
  categoryId: ID;
  amount: number;
  date: string; // yyyy-MM-dd
  paymentMethodId: ID;
  notes?: string;
}

export const expenseInputSchema = z.object({
  item: z.string().trim().min(1).max(200),
  categoryId: z.string().min(1),
  amount: z.number().positive().finite(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethodId: z.string().min(1),
  notes: z.string().max(1000).optional(),
});
```

**Replace with:**

```ts
export interface Expense extends BaseEntity {
  item: string;
  categoryId: ID;
  amount: number;
  date: string; // yyyy-MM-dd
  paymentMethodId: ID;
  store?: string;
  notes?: string;
}

export const expenseInputSchema = z.object({
  item: z.string().trim().min(1).max(200),
  categoryId: z.string().min(1),
  amount: z.number().positive().finite(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethodId: z.string().min(1),
  store: z.string().trim().max(120).optional(),
  notes: z.string().max(1000).optional(),
});
```

`ExpenseInput`, `CreateExpense`, and `UpdateExpense` are all derived from this schema, so they pick
up `store` automatically.

---

## Part 2 — The form field (`src/features/expenses/components/ExpenseFormDialog.tsx`) — REQUIRED

Three small edits in this file: default values, the input control, and the submit payload.

### 2a. Default values — `buildDefaults()`

**Find** (the edit/duplicate branch):

```ts
    return {
      item: initial.item,
      amount: initial.amount,
      date: mode === 'duplicate' ? todayISO() : initial.date,
      categoryId: initial.categoryId,
      paymentMethodId: initial.paymentMethodId,
      notes: initial.notes ?? '',
    };
```

**Replace with:**

```ts
    return {
      item: initial.item,
      amount: initial.amount,
      date: mode === 'duplicate' ? todayISO() : initial.date,
      categoryId: initial.categoryId,
      paymentMethodId: initial.paymentMethodId,
      store: initial.store ?? '',
      notes: initial.notes ?? '',
    };
```

**Find** (the add branch, a few lines below):

```ts
  return {
    item: '',
    amount: undefined,
    date: todayISO(),
    categoryId: defaultCategoryId,
    paymentMethodId: defaultPaymentMethodId,
    notes: '',
  };
```

**Replace with:**

```ts
  return {
    item: '',
    amount: undefined,
    date: todayISO(),
    categoryId: defaultCategoryId,
    paymentMethodId: defaultPaymentMethodId,
    store: '',
    notes: '',
  };
```

### 2b. The input control

The `store` field is a plain text input, so it uses `register()` — no `<Controller>` needed. Place
it after the Payment Method `<Controller>` block and before the Notes `<TextField>`.

**Find** (the Notes field near the bottom of the `<Stack>`):

```tsx
                <TextField
                  label="Notes"
                  fullWidth
                  multiline
                  minRows={2}
                  error={Boolean(errors.notes)}
                  helperText={errors.notes?.message ?? 'Optional'}
                  {...register('notes')}
                />
```

**Replace with** (adds the Store field immediately above Notes):

```tsx
                <TextField
                  label="Store"
                  fullWidth
                  placeholder="e.g. Walmart, Publix, Amazon"
                  error={Boolean(errors.store)}
                  helperText={errors.store?.message ?? 'Optional'}
                  {...register('store')}
                />

                <TextField
                  label="Notes"
                  fullWidth
                  multiline
                  minRows={2}
                  error={Boolean(errors.notes)}
                  helperText={errors.notes?.message ?? 'Optional'}
                  {...register('notes')}
                />
```

> Prefer it higher up, e.g. right after the **Item** field? Just move the new `<TextField>` block
> there instead — the placement is purely visual.

### 2c. Submit payload — `onSubmit`

The payload is built explicitly (fields aren't spread), so you must add `store` here or it will be
dropped on save. Empty/whitespace values become `undefined` so they aren't stored.

**Find:**

```ts
    const payload: ExpenseInput = {
      item: values.item.trim(),
      amount: values.amount,
      date: values.date,
      categoryId: values.categoryId,
      paymentMethodId: values.paymentMethodId,
      notes: values.notes && values.notes.trim().length > 0 ? values.notes.trim() : undefined,
    };
```

**Replace with:**

```ts
    const payload: ExpenseInput = {
      item: values.item.trim(),
      amount: values.amount,
      date: values.date,
      categoryId: values.categoryId,
      paymentMethodId: values.paymentMethodId,
      store: values.store && values.store.trim().length > 0 ? values.store.trim() : undefined,
      notes: values.notes && values.notes.trim().length > 0 ? values.notes.trim() : undefined,
    };
```

---

## Part 3 — Persist on create (`src/repositories/dexie/DexieExpenseRepository.ts`) — REQUIRED

`create()` and `bulkCreate()` build the stored entity through the private `toEntity()` helper, which
copies fields **one by one**. If you don't add `store` here, it will never be written to the
database, even though the form collects it. (`update()` uses `{ ...existing, ...patch }`, so edits
already carry `store` through — no change needed there.)

**Find:**

```ts
  private toEntity(input: CreateExpense, now: number): Expense {
    return {
      id: newId(),
      item: input.item,
      categoryId: input.categoryId,
      amount: input.amount,
      date: input.date,
      paymentMethodId: input.paymentMethodId,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };
  }
```

**Replace with:**

```ts
  private toEntity(input: CreateExpense, now: number): Expense {
    return {
      id: newId(),
      item: input.item,
      categoryId: input.categoryId,
      amount: input.amount,
      date: input.date,
      paymentMethodId: input.paymentMethodId,
      store: input.store,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };
  }
```

> ✅ **After Parts 1–3** the Store field appears on the Add/Edit form, saves, and round-trips
> through edit. Run the app (`npm run dev`) and confirm before continuing.

---

## Part 4 — Show it in the details view (`src/features/expenses/components/ExpenseDetailsDialog.tsx`) — RECOMMENDED

Display the store (only when set), mirroring how `notes` is shown.

**Find:**

```tsx
            {expense.notes ? (
              <DetailRow label="Notes">
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {expense.notes}
                </Typography>
              </DetailRow>
            ) : null}
```

**Replace with** (adds a Store row just above Notes):

```tsx
            {expense.store ? (
              <DetailRow label="Store">
                <Typography variant="body1">{expense.store}</Typography>
              </DetailRow>
            ) : null}

            {expense.notes ? (
              <DetailRow label="Notes">
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {expense.notes}
                </Typography>
              </DetailRow>
            ) : null}
```

---

## Part 5 — Show it as a table column (`src/features/expenses/pages/ExpensesPage.tsx`) — RECOMMENDED

Add a "Store" column to the expenses list. Columns are built with `columnHelper` inside a `useMemo`.

**Find** (the Item column):

```tsx
      columnHelper.accessor('item', {
        id: 'item',
        header: 'Item',
        cell: (info) => (
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {info.getValue()}
          </Typography>
        ),
      }),
```

**Replace with** (adds a Store column right after Item):

```tsx
      columnHelper.accessor('item', {
        id: 'item',
        header: 'Item',
        cell: (info) => (
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {info.getValue()}
          </Typography>
        ),
      }),
      columnHelper.accessor('store', {
        id: 'store',
        header: 'Store',
        cell: (info) => (
          <Typography variant="body2" color="text.secondary">
            {info.getValue() ?? '—'}
          </Typography>
        ),
      }),
```

Notes:
- The column is display-only. The header won't be sortable through the sort dropdown (that list
  lives in the filter bar and is driven by the repository's sort fields) — that's fine for a
  free-text field.
- Alignment defaults to left, which is what you want. No change to `RIGHT_ALIGNED` needed.

---

## Part 6 — CSV & JSON export (`src/services/exportService.ts`) — OPTIONAL

So the exported CSV includes a Store column. **Order matters**: the header row and each data row
must line up.

**Find:**

```ts
export const CSV_HEADER: readonly string[] = [
  'Date',
  'Purchase Item',
  'Category',
  'Amount',
  'Payment Method',
  'Notes',
];
```

**Replace with:**

```ts
export const CSV_HEADER: readonly string[] = [
  'Date',
  'Purchase Item',
  'Category',
  'Amount',
  'Payment Method',
  'Store',
  'Notes',
];
```

**Find:**

```ts
    rows.push([
      expense.date,
      expense.item,
      categoryNameById.get(expense.categoryId) ?? '',
      expense.amount,
      paymentNameById.get(expense.paymentMethodId) ?? '',
      expense.notes ?? '',
    ]);
```

**Replace with:**

```ts
    rows.push([
      expense.date,
      expense.item,
      categoryNameById.get(expense.categoryId) ?? '',
      expense.amount,
      paymentNameById.get(expense.paymentMethodId) ?? '',
      expense.store ?? '',
      expense.notes ?? '',
    ]);
```

> **JSON export** (`buildBackupData`) serializes the whole `Expense` object, so `store` is already
> included there automatically — no change needed for JSON export.

---

## Part 7 — CSV import (`src/services/importService.ts`) — OPTIONAL

So a CSV that has a `Store` column is read back in. Column lookup is by header name and tolerant of
missing columns, so this stays backward-compatible with old CSVs.

**Find** (the column-index lookups):

```ts
  const dateIdx = findCol('date');
  const itemIdx = findCol('purchase item', 'item');
  const amountIdx = findCol('amount');
  const categoryIdx = findCol('category');
  const paymentIdx = findCol('payment method', 'payment');
  const notesIdx = findCol('notes', 'note');
```

**Replace with:**

```ts
  const dateIdx = findCol('date');
  const itemIdx = findCol('purchase item', 'item');
  const amountIdx = findCol('amount');
  const categoryIdx = findCol('category');
  const paymentIdx = findCol('payment method', 'payment');
  const storeIdx = findCol('store');
  const notesIdx = findCol('notes', 'note');
```

**Find** (inside the row loop, where the expense object is assembled):

```ts
      const notes = notesIdx >= 0 ? (row[notesIdx] ?? '').trim() : '';
      const expense: CreateExpense = {
        item,
        categoryId,
        amount,
        date,
        paymentMethodId,
      };
      if (notes !== '') expense.notes = notes;
      toCreate.push(expense);
```

**Replace with:**

```ts
      const store = storeIdx >= 0 ? (row[storeIdx] ?? '').trim() : '';
      const notes = notesIdx >= 0 ? (row[notesIdx] ?? '').trim() : '';
      const expense: CreateExpense = {
        item,
        categoryId,
        amount,
        date,
        paymentMethodId,
      };
      if (store !== '') expense.store = store;
      if (notes !== '') expense.notes = notes;
      toCreate.push(expense);
```

---

## Part 8 — JSON backup restore (`src/models/backup.ts`) — OPTIONAL

`importBackupFromJson` validates each stored expense through `storedExpenseSchema`, which rebuilds
the object field-by-field in its `.transform()`. Add `store` in both spots so it survives a restore.
Because it's optional, older backups (without `store`) still import fine.

**Find:**

```ts
export const storedExpenseSchema = z
  .object({
    id: z.string().min(1),
    item: z.string().trim().min(1),
    categoryId: z.string().min(1),
    amount: z.number().finite().positive(),
    date: z.string().regex(ISO_DATE_REGEX),
    paymentMethodId: z.string().min(1),
    notes: z.string().optional(),
    createdAt: z.number().finite().optional(),
    updatedAt: z.number().finite().optional(),
  })
  .transform((e) => {
    const now = Date.now();
    return {
      id: e.id,
      item: e.item,
      categoryId: e.categoryId,
      amount: e.amount,
      date: e.date,
      paymentMethodId: e.paymentMethodId,
      notes: e.notes,
      createdAt: e.createdAt ?? now,
      updatedAt: e.updatedAt ?? now,
    };
  });
```

**Replace with:**

```ts
export const storedExpenseSchema = z
  .object({
    id: z.string().min(1),
    item: z.string().trim().min(1),
    categoryId: z.string().min(1),
    amount: z.number().finite().positive(),
    date: z.string().regex(ISO_DATE_REGEX),
    paymentMethodId: z.string().min(1),
    store: z.string().optional(),
    notes: z.string().optional(),
    createdAt: z.number().finite().optional(),
    updatedAt: z.number().finite().optional(),
  })
  .transform((e) => {
    const now = Date.now();
    return {
      id: e.id,
      item: e.item,
      categoryId: e.categoryId,
      amount: e.amount,
      date: e.date,
      paymentMethodId: e.paymentMethodId,
      store: e.store,
      notes: e.notes,
      createdAt: e.createdAt ?? now,
      updatedAt: e.updatedAt ?? now,
    };
  });
```

---

## Part 9 — Make search match on store (`src/repositories/dexie/DexieExpenseRepository.ts`) — OPTIONAL

The expenses list search box currently matches item, notes, category name, and payment name. To let
it match the store name too, extend the `matches()` method.

**Find:**

```ts
    if (searchMatch) {
      const inItem = e.item.toLowerCase().includes(searchMatch.term);
      const inNotes = e.notes ? e.notes.toLowerCase().includes(searchMatch.term) : false;
      const inCategory = searchMatch.categoryIds.has(e.categoryId);
      const inPayment = searchMatch.paymentMethodIds.has(e.paymentMethodId);
      if (!inItem && !inNotes && !inCategory && !inPayment) return false;
    }
```

**Replace with:**

```ts
    if (searchMatch) {
      const inItem = e.item.toLowerCase().includes(searchMatch.term);
      const inNotes = e.notes ? e.notes.toLowerCase().includes(searchMatch.term) : false;
      const inStore = e.store ? e.store.toLowerCase().includes(searchMatch.term) : false;
      const inCategory = searchMatch.categoryIds.has(e.categoryId);
      const inPayment = searchMatch.paymentMethodIds.has(e.paymentMethodId);
      if (!inItem && !inNotes && !inStore && !inCategory && !inPayment) return false;
    }
```

---

## Part D — Index the field (`src/storage/db.ts`) — ONLY IF you need to filter/sort by store

**You do not need this** for a normal free-text field. Dexie stores any object property whether or
not it's indexed; `store` is fully saved and readable after Parts 1–3. Add an index *only* if you
later want a dedicated store filter or DB-level sort on store.

If you do, you must bump the Dexie version (never edit `version(1)` in place — add a new version).

**Find:**

```ts
    this.version(1).stores({
      expenses:
        '&id, date, categoryId, paymentMethodId, amount, createdAt, [date+categoryId], [date+paymentMethodId]',
      categories: '&id, &nameLower, sortOrder, createdAt',
      paymentMethods: '&id, &nameLower, sortOrder, createdAt',
      settings: '&id',
    });
```

**Replace with** (keep v1, add v2 that adds the `store` index):

```ts
    this.version(1).stores({
      expenses:
        '&id, date, categoryId, paymentMethodId, amount, createdAt, [date+categoryId], [date+paymentMethodId]',
      categories: '&id, &nameLower, sortOrder, createdAt',
      paymentMethods: '&id, &nameLower, sortOrder, createdAt',
      settings: '&id',
    });
    this.version(2).stores({
      expenses:
        '&id, date, categoryId, paymentMethodId, amount, store, createdAt, [date+categoryId], [date+paymentMethodId]',
    });
```

Dexie migrates existing rows automatically; only the changed store (`expenses`) needs re-declaring in
the new version. Wiring an actual store filter into the UI/query is extra work beyond this guide.

---

## Verify your changes

From the project root:

```bash
npm run typecheck   # TypeScript must pass — catches any field you missed
npm run lint        # ESLint / formatting
npm run dev         # then open the app and test the flow below
```

Manual checklist:

1. Open **Expenses → Add Expense**. The **Store** field is visible with the placeholder.
2. Add an expense with a store (e.g. `Amazon`) → it saves without error.
3. **View** that expense → the Store row shows (Part 4).
4. The list shows a **Store** column (Part 5).
5. **Edit** the expense → the store value is pre-filled and saves.
6. Leave Store blank → saves fine, and the details view omits the empty Store row.
7. (If you did Parts 6–8) **Settings → export CSV** shows a `Store` column; re-importing it keeps
   the store; a JSON backup/restore preserves store.

## Notes on existing data

- Expenses created **before** this change simply have no `store` value. Because the field is
  optional, they display as `—` in the table and omit the Store row in details. Nothing breaks and
  no migration is required.
- You did **not** change `version(1)` of the Dexie schema (unless you opted into Part D), so no
  local database reset is needed.

## Rollback

Every change above is additive. To undo, remove the lines you added (the `store` property /
`z.string()...optional()` rule / `store:` assignments / the Store field, column, and detail row).
Nothing else references `store`, so removal is clean.
