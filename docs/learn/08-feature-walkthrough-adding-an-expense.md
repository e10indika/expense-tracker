# 8. Feature Walkthrough: Adding an Expense 🟡

This is the **capstone** guide. We're going to follow *one single action* — clicking "Add
Expense," filling in the form, and hitting save — all the way through the app, touching
every layer you've learned about. By the end, the whole architecture will feel like one
connected machine rather than a pile of separate parts.

Keep the earlier guides handy; we'll link back as each piece appears.

---

## The whole journey on one map

```mermaid
sequenceDiagram
    participant You
    participant Btn as "Add Expense" button
    participant DP as ExpenseDialogProvider
    participant Form as ExpenseFormDialog
    participant RHF as React Hook Form + Zod
    participant Mut as useCreateExpense (mutation)
    participant Repo as DexieExpenseRepository
    participant DB as IndexedDB (Dexie)
    participant Q as TanStack Query cache
    participant UI as Table + Dashboard

    You->>Btn: click
    Btn->>DP: openAdd()
    DP->>Form: open the dialog (mode = "add")
    You->>Form: type item, amount, date, category…
    You->>Form: click "Add Expense"
    Form->>RHF: handleSubmit runs validation
    RHF-->>Form: valid ✅ → call onSubmit(values)
    Form->>Mut: createExpense.mutateAsync(payload)
    Mut->>Repo: expenses.create(input)
    Repo->>DB: add the new row (with id + timestamps)
    DB-->>Repo: saved
    Repo-->>Mut: the new Expense
    Mut->>Q: invalidate expenses, dashboard, analytics
    Q->>Repo: auto-refetch the stale data
    Repo->>DB: read fresh data
    DB-->>Q: updated results
    Q-->>UI: components re-draw automatically
    Form->>You: "Expense added ✅" + dialog closes
```

Now let's walk each step with the real code.

---

## Step 1: The button — openable from anywhere

There's an "Add Expense" button in the top bar (visible on every screen) and on the
Expenses and Dashboard pages. They all do the same thing. Here's the top bar's
(`src/components/layout/TopBar.tsx`):

```tsx
const { openAdd } = useExpenseDialog();
// ...
<Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
  Add Expense
</Button>
```

`onClick={openAdd}` — clicking calls `openAdd`. But where does `openAdd` come from? From
`useExpenseDialog()` — a **context** hook. This is why the button works identically from
anywhere: the dialog is managed centrally, not by each page.

---

## Step 2: The dialog manager (context)

Remember the `ExpenseDialogProvider` from the provider stack in
[Guide 4](./04-how-the-app-starts.md)? It lives at
`src/features/expenses/context/ExpenseDialogProvider.tsx` and it's the central controller
for the Add/Edit/View dialogs. It holds the dialog's state and exposes functions to open
it:

```tsx
export function ExpenseDialogProvider({ children }: ExpenseDialogProviderProps) {
  const [form, setForm] = useState<FormState>(CLOSED_FORM);
  // ...
  const openAdd = useCallback(() => {
    setForm({ open: true, mode: 'add', initial: undefined });
  }, []);

  const value = useMemo(() => ({ openAdd, openEdit, openDuplicate, openView }), [...]);

  return (
    <ExpenseDialogContext.Provider value={value}>
      {children}
      <ExpenseFormDialog open={form.open} mode={form.mode} initial={form.initial} onClose={closeForm} />
      {/* ...ExpenseDetailsDialog... */}
    </ExpenseDialogContext.Provider>
  );
}
```

What's happening:

- `form` is **state** ([Guide 6](./06-state-and-data-fetching.md)) tracking whether the
  dialog is open, and in which mode (`add` / `edit` / `duplicate`).
- `openAdd()` sets that state to `{ open: true, mode: 'add' }`.
- Because the provider *renders* `<ExpenseFormDialog open={form.open} ... />`, flipping
  `form.open` to `true` makes the dialog appear.
- `openAdd` (and friends) are shared through `ExpenseDialogContext`, and any component
  reaches them via the `useExpenseDialog()` hook.

So Step 1 → Step 2 is: **button calls `openAdd()` → provider flips state → dialog opens.**
This is a clean example of **UI state managed by context**.

---

## Step 3: The form appears and you fill it in

Now `ExpenseFormDialog` ([Guide 7](./07-forms-and-validation.md)) is on screen. As you saw,
it's set up with React Hook Form + Zod:

```ts
const { control, register, handleSubmit, formState: { errors } } = useForm<ExpenseInput>({
  resolver: zodResolver(expenseInputSchema),
  defaultValues: buildDefaults(mode, initial, defaultCategoryId, defaultPaymentMethodId),
});
```

The category and payment-method dropdowns are populated from the database via
`useCategories()` and `usePaymentMethods()`, and the Item/Store autocompletes from
`useExpenseSuggestions()` — all queries from
[Guide 6](./06-state-and-data-fetching.md). Notice how layers already interconnect: the
form *reads* data (queries) to offer choices, and will *write* data (a mutation) on submit.

You type: Item = "Coffee", Amount = 4.50, Date = today, Category = Food, Payment = Cash.
You leave Quantity, Unit, Store and Notes empty, and leave "Include in analysis" on.

---

## Step 4: You hit "Add Expense" → validation

The form's `<form onSubmit={handleSubmit(onSubmit)}>` runs. `handleSubmit` validates every
field against `expenseInputSchema` first:

- If something's invalid (say Amount is empty), it populates `errors`, the field turns red,
  and **`onSubmit` is not called.** You fix it and try again.
- If everything's valid, `onSubmit(values)` runs with clean, typed data.

This is the guard that guarantees only good data proceeds past this point.

---

## Step 5: onSubmit calls the mutation

```ts
const onSubmit: SubmitHandler<ExpenseInput> = async (values) => {
  const payload: ExpenseInput = { item: values.item.trim(), amount: values.amount, /* … */ };
  try {
    // (add / duplicate branch)
    await createExpense.mutateAsync(payload);
    notify({ message: 'Expense added', severity: 'success' });
    onClose();
  } catch (error) {
    notify({ message: /* error message */, severity: 'error' });
  }
};
```

`createExpense` came from `useCreateExpense()`. Calling `mutateAsync(payload)` kicks off the
**mutation** — the "changing data" tool from [Guide 6](./06-state-and-data-fetching.md).

---

## Step 6: The mutation runs the repository

Inside `useCreateExpense` (`src/features/expenses/hooks/useExpenses.ts`):

```ts
return useMutation({
  mutationFn: (input: CreateExpense) => expenses.create(input),
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
  },
});
```

The `mutationFn` calls `expenses.create(input)` — that's the **repository** (the librarian
from [Guide 5](./05-the-data-layer.md)). The UI still has no idea a database exists; it just
asks the librarian to store the expense.

---

## Step 7: The repository writes to IndexedDB

`expenses` here is a `DexieExpenseRepository`. Its `create`
(`src/repositories/dexie/DexieExpenseRepository.ts`):

```ts
async create(input: CreateExpense): Promise<Expense> {
  const now = Date.now();
  const entity = this.toEntity(input, now);   // adds a unique id + createdAt/updatedAt
  await this.db.expenses.add(entity);          // writes to IndexedDB
  return entity;
}
```

And `toEntity` fills in the fields the form didn't provide:

```ts
private toEntity(input: CreateExpense, now: number): Expense {
  return {
    id: newId(),                 // crypto.randomUUID() — a fresh unique id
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

> Note that it copies **field by field** rather than spreading `...input`. That's a
> deliberate choice — the entity is built from exactly the fields the model declares — but it
> also means adding a new field to an expense requires adding a line here. That gotcha gets
> its own section in [Guide 12](./12-try-it-yourself-add-a-feature.md).

`await this.db.expenses.add(entity)` is the actual write into the browser's IndexedDB. Once
it resolves, your coffee is permanently saved on your device. This is the lowest layer —
the "back-room archive" the librarian manages.

---

## Step 8: Success → invalidation → automatic refresh

The write succeeds, so the mutation's `onSuccess` fires. It **invalidates** three groups of
cached data ([Guide 6](./06-state-and-data-fetching.md)):

- `queryKeys.expenses.all` → the Expenses table, the Item Grid's date range, and the
  item/store suggestions are now stale.
- `queryKeys.dashboard.all` → the Dashboard stats are now stale.
- `queryKeys.analytics.all` → every Analytics chart is now stale.

Three lines, because keys are **hierarchical**: invalidating the `['expenses']` parent
sweeps every child key beneath it, no matter how many filter combinations are cached.

TanStack Query sees these are stale *and* currently being displayed, so it **automatically
re-runs their query functions** — which go back through the repository to read fresh data
from IndexedDB. When the fresh data arrives, the components holding those queries re-draw.

**This is the moment the magic pays off:** the Expenses table shows your new "Coffee" row,
the Dashboard's "Today" total goes up by $4.50, the Item Grid grows a "Coffee" row, and
"Coffee" starts appearing in the Item autocomplete — and *nobody wrote code to manually
update them*. They subscribed to the data; the data changed; they refreshed.

---

## Step 9: Feedback and cleanup

Back in `onSubmit`, after the `await` completes:

- `notify({ message: 'Expense added', severity: 'success' })` shows a green pop-up
  (a **snackbar**) via the `SnackbarProvider` ([Guide 9](./09-theming-and-ui-building-blocks.md)).
- `onClose()` closes the dialog (flipping that context state back to closed).

You're returned to your screen, the new expense already visible. Done. 🎉

---

## Why this design is worth it

Look back at how many independent layers cooperated:

| Layer | Its job in this flow | Guide |
|-------|---------------------|-------|
| Context (`ExpenseDialogProvider`) | Open the dialog from anywhere | [4](./04-how-the-app-starts.md) |
| Form (RHF + Zod) | Capture & validate input | [7](./07-forms-and-validation.md) |
| Mutation (`useCreateExpense`) | Orchestrate the change + invalidation | [6](./06-state-and-data-fetching.md) |
| Repository (`DexieExpenseRepository`) | Actually store the data | [5](./05-the-data-layer.md) |
| Database (Dexie/IndexedDB) | Persist it on your device | [5](./05-the-data-layer.md) |
| Query cache | Refresh everything that depends on it | [6](./06-state-and-data-fetching.md) |
| Snackbar | Tell you it worked | [9](./09-theming-and-ui-building-blocks.md) |

Each layer has **one job** and doesn't need to know how the others work internally. The form
doesn't know about IndexedDB. The repository doesn't know about the UI. The table doesn't
know an expense was added — it just knows its data got refreshed. That separation is what
keeps a growing app understandable.

---

## ✅ What you learned

- A single "Add Expense" action flows through **button → dialog context → form →
  validation → mutation → repository → IndexedDB → invalidation → automatic UI refresh →
  notification.**
- The dialog is opened centrally via **context**, so the button works from anywhere.
- The **repository** does the real write; the UI never touches the database.
- **Invalidation** is what makes the table and dashboard update themselves — the payoff of
  everything in Guides 5–7 working together.

➡️ **Next:** [Guide 9: Theming & UI building blocks](./09-theming-and-ui-building-blocks.md)
— the reusable pieces that give the app its consistent look and feel.
