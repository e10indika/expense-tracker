# 12. Try It Yourself: Add a Feature 🟡

You've read a lot. Now let's *build* something small, end to end. This is where the ideas
stop being abstract and start feeling like yours. We'll add an optional **"Tags"** field to
expenses — a little free-text box like "work, reimbursable".

> This guide is a **practice recipe**, not a change we've made for you. Follow it in your
> own copy of the code, one step at a time. If something breaks, that's part of learning —
> the error messages will teach you.

We'll touch the layers in the natural order you learned them: **model → repository → form →
(optional) display.** That order is a great habit: define the data first, make it storable,
then let the user enter it, then show it.

Keep the app running with `npm run dev` in one terminal so you see changes live.

---

## Before you start: how to check your work

You'll lean on two commands constantly:

- **`npm run typecheck`** — asks TypeScript to check the whole project for type mistakes
  *without* running it. This is your best friend: if you add a field in one place and forget
  it in another, TypeScript usually tells you exactly which file and line to fix.
- **`npm run dev`** — the live app. After each step, look at the browser to see the effect.

A good rhythm: make a small change → run `npm run typecheck` → fix what it flags → check the
browser. Repeat.

---

## Step 1 — The model: give an expense a `tags` field

Open `src/models/expense.ts`. Add `tags` to both the **interface** (the shape) and the
**Zod schema** (the rules).

In the interface (shortened here — the real one has a few more optional fields):

```ts
export interface Expense extends BaseEntity {
  item: string;
  categoryId: ID;
  amount: number;
  qty?: number;
  unit?: string;
  date: string; // yyyy-MM-dd
  paymentMethodId: ID;
  store?: string;
  notes?: string;
  excludeFromAnalysis?: boolean;
  tags?: string;   // 👈 add this — optional free text
}
```

> **Good news: this exact exercise has been done for real.** `store` was added to the app
> using precisely these steps, and there's a complete written record of it in
> `ADD_STORE_FIELD_GUIDE.md` at the top of the repository — including the optional extras
> (export, import, backup, search). Do the `tags` exercise below yourself first, then read
> that guide to compare notes.

In the schema, right after `notes`:

```ts
export const expenseInputSchema = z.object({
  // ...existing fields...
  notes: z.string().max(1000).optional(),
  tags: z.string().max(200).optional(),   // 👈 add this
});
```

**Why both?** The interface teaches TypeScript that expenses *may* have `tags`
(compile-time). The schema teaches Zod how to *validate* it (run-time). Because
`ExpenseInput` is derived from the schema (`z.infer<...>`), adding it to the schema
automatically adds it to the form's type too. See [Guide 5](./05-the-data-layer.md) and
[Guide 7](./07-forms-and-validation.md) if this feels fuzzy.

> **Do I need to change the database (`src/storage/db.ts`)?** No! Dexie stores whatever
> fields are on the object. You only list a field in `stores({...})` if you want to *index*
> it (for fast searching/sorting). Plain stored fields like `tags` need no schema change.

---

## Step 2 — The repository: make sure `tags` gets saved

This is the step beginners most often miss, so read carefully. Open
`src/repositories/dexie/DexieExpenseRepository.ts` and find `toEntity`:

```ts
private toEntity(input: CreateExpense, now: number): Expense {
  return {
    id: newId(),
    item: input.item,
    categoryId: input.categoryId,
    amount: input.amount,
    qty: input.qty,
    unit: input.unit,
    date: input.date,
    paymentMethodId: input.paymentMethodId,
    store: input.store,
    notes: input.notes,
    excludeFromAnalysis: input.excludeFromAnalysis,
    createdAt: now,
    updatedAt: now,
  };
}
```

Notice it builds the new expense **field by field** — it does *not* just copy everything
from `input`. So a new `tags` field would be silently dropped unless you add it:

```ts
    notes: input.notes,
    tags: input.tags,      // 👈 add this line
    excludeFromAnalysis: input.excludeFromAnalysis,
```

**Gotcha explained:** the *create* path lists fields explicitly, so you must add `tags`
here. The *update* path is different — look at the `update` method:

```ts
const updated: Expense = {
  ...existing,
  ...patch,          // 👈 this spreads all patched fields, including tags, automatically
  id: existing.id,
  createdAt: existing.createdAt,
  updatedAt: Date.now(),
};
```

The `...patch` spread already carries `tags` through, so **editing** an expense needs no
change here. Only **creating** did. This asymmetry is exactly the kind of thing
`npm run typecheck` won't catch (both are valid TypeScript) — so it's worth understanding,
not just trusting the compiler.

> **Do the hooks need changing?** No. `useCreateExpense` / `useUpdateExpense`
> ([Guide 6](./06-state-and-data-fetching.md)) just pass the whole input along and invalidate
> queries. They don't name individual fields, so they carry `tags` for free.

---

## Step 3 — The form: let the user type tags

Open `src/features/expenses/components/ExpenseFormDialog.tsx`. Two edits.

**3a. Add `tags` to the default values** in `buildDefaults`. There are two `return`s — one
for edit/duplicate, one for a fresh form. Add `tags` to both:

```ts
// in the edit/duplicate branch:
return {
  item: initial.item,
  // ...
  notes: initial.notes ?? '',
  tags: initial.tags ?? '',        // 👈 add
};

// in the blank branch:
return {
  item: '',
  // ...
  notes: '',
  tags: '',                        // 👈 add
};
```

**3b. Add the input field.** Find the "Notes" `<TextField>` near the bottom of the form and
add a similar one after it:

```tsx
<TextField
  label="Tags"
  fullWidth
  error={Boolean(errors.tags)}
  helperText={errors.tags?.message ?? 'Optional, comma-separated'}
  {...register('tags')}
/>
```

`{...register('tags')}` wires this box to the `tags` field, exactly like `item` and `notes`
([Guide 7](./07-forms-and-validation.md)). Because `tags` is in the schema, validation and
error display work automatically.

**3c. The other easy-to-miss step** — `onSubmit` also builds its `payload` field by field
(just like `toEntity` did). Find it and add `tags`:

```ts
const payload: ExpenseInput = {
  item: values.item.trim(),
  amount: values.amount,
  // …qty, unit, date, categoryId, paymentMethodId, store…
  notes: values.notes && values.notes.trim().length > 0 ? values.notes.trim() : undefined,
  tags: values.tags && values.tags.trim().length > 0 ? values.tags.trim() : undefined,  // 👈 add
  excludeFromAnalysis: values.excludeFromAnalysis === true,
};
```

Save, and in the browser open "Add Expense" — you should see your new Tags box. Add an
expense with some tags.

---

## Step 4 (optional) — Show the tags

Right now tags are saved but not displayed. Let's show them in the expense **details**
popup. Open `src/features/expenses/components/ExpenseDetailsDialog.tsx` and add a row after
the Notes row:

```tsx
{expense.tags ? (
  <DetailRow label="Tags">
    <Typography variant="body1">{expense.tags}</Typography>
  </DetailRow>
) : null}
```

`DetailRow` is a small helper already defined in that file. The `expense.tags ? ... : null`
pattern means "only show this row if there are tags." Now click an expense's 👁️ View button
and you'll see your tags.

---

## Step 5 — Verify everything

1. Run `npm run typecheck`. Fix anything it flags (it will point you to the exact spot).
2. In the browser: add a new expense with tags → confirm it appears in details.
3. Edit that expense's tags → confirm the change sticks (this exercises the `...patch`
   path from Step 2).
4. Reload the page → confirm the tags are still there (proof they were saved to IndexedDB).

If all four pass, congratulations — you just added a feature that touched the model, the
repository, the form, and the UI, and you understand *why* each change was needed. 🎉

---

## A second idea to try on your own

Want more practice with less wiring? Add a **new stat card to the Dashboard** — say
"This Week's average per day."

Rough plan:
1. In `src/repositories/dexie/DexieAnalyticsRepository.ts`, `getDashboardStats()` already
   computes `week` totals. You could compute a weekly average similarly to how
   `averageDailyThisMonth` is done, and add a field to the `DashboardStats` interface in
   `src/repositories/AnalyticsRepository.ts`.
2. In `src/features/dashboard/pages/DashboardPage.tsx`, add another `<MetricCard>` in the
   grid that displays your new number with `formatValue(...)`.

This one lives almost entirely in the analytics repository + the dashboard page — a good
exercise in the aggregation ideas from [Guide 10](./10-charts-and-analytics.md).

---

## General tips & gotchas

- **Follow the type errors.** They feel scary at first but they're a to-do list. Each one
  names a file and line.
- **Watch for field-by-field code.** As you saw, `toEntity` and the form's `payload` list
  fields explicitly. Spreads (`...input`, `...patch`) carry new fields automatically;
  explicit lists don't. Know which you're editing.
- **Change one layer at a time and check.** Don't edit five files then run the app. Small
  steps make problems obvious.
- **The database remembers.** If you experiment a lot, use Settings → *Reset application* to
  start clean, or your browser's dev tools to clear IndexedDB.
- **You can't break anything permanent.** It's all local to your browser. Experiment freely.

---

## ✅ What you learned

- To add a data field you generally touch: **model** (interface + Zod schema) → **repository**
  (the explicit `create` path) → **form** (defaults + input + submit payload) → **display**.
- **Spreads carry new fields automatically; explicit field lists don't** — that's the most
  common beginner gotcha, and it lives in `toEntity` and the form's `payload`.
- Plain stored fields need **no database schema change** — only indexed fields go in
  `stores({...})`.
- **`npm run typecheck`** is your guide, and **`npm run dev`** shows the result. Small steps,
  checked often, win.

🎓 **You've built something.** Head back to the [index](./README.md) any time to revisit a
topic.

➡️ **Next, going deeper:** [Guide 13: The Item Grid](./13-the-item-grid.md) — how a flat list
of expenses becomes a spreadsheet-style pivot, and then
[Guide 14: Drill-down & skipping analysis](./14-drilldown-and-skip-analysis.md) — how a chart
click finds the records behind a total.
