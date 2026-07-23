# 7. Forms & Validation 🟡

Every time you add or edit an expense, you fill in a **form**. Forms look simple but are
surprisingly fiddly to build well. This guide shows how the app handles them, using the
real **Add/Edit Expense** form (`src/features/expenses/components/ExpenseFormDialog.tsx`).

Two tools do the heavy lifting:
- **React Hook Form** — tracks *what you typed*.
- **Zod** — checks that *what you typed is valid*.

They're joined together by a small connector called `zodResolver`.

---

## The problem a form has to solve

Think about everything an "Add Expense" form must do:

1. Keep track of the current value of every field (item, amount, date, category, …).
2. Update those values as you type.
3. Check the values are valid ("amount must be positive", "item can't be blank").
4. Show error messages next to the fields that are wrong.
5. On submit, gather it all up and save it — but only if everything's valid.
6. Reset itself when reopened.

Doing all this manually means a lot of `useState` and hand-written checks. React Hook Form
+ Zod reduce it to a few clean lines.

---

## Controlled inputs: the core idea

First, a key concept. An input box (like a text field) has a value. Who "owns" that value?

- **Uncontrolled**: the browser's `<input>` owns it; you read it only when needed.
- **Controlled**: your code owns the value in state; the input just displays it, and every
  keystroke updates your state.

*Analogy:* A controlled input is like a thermostat display — the *real* temperature setting
lives in your program's memory, and the display always mirrors it. Type a key → update the
memory → the display re-draws.

React Hook Form manages this ownership for you, efficiently, so you rarely write the
`useState` yourself.

---

## Step 1: Setting up the form

Here's the setup at the top of the component:

```ts
const {
  control,
  register,
  handleSubmit,
  reset,
  formState: { errors },
} = useForm<ExpenseInput>({
  resolver: zodResolver(expenseInputSchema),
  defaultValues: buildDefaults(mode, initial, defaultCategoryId, defaultPaymentMethodId),
});
```

`useForm` is React Hook Form's main hook. It hands back a toolkit:

- **`register`** — connects a simple input (like a text box) to the form.
- **`control`** — connects *complex* inputs (like the date picker and dropdowns) to the
  form.
- **`handleSubmit`** — wraps your submit function; it validates first, and only calls your
  code if everything passes.
- **`reset`** — refills the form with fresh default values.
- **`formState.errors`** — an object holding the current validation error for each field.

And two important options:

- **`defaultValues`** — the starting values. `buildDefaults(...)` returns blank values for
  "add" mode, or the existing expense's values for "edit"/"duplicate" mode.
- **`resolver: zodResolver(expenseInputSchema)`** — this is the bridge to Zod. It tells the
  form: "validate every value against this Zod schema." Remember `expenseInputSchema` from
  [Guide 5](./05-the-data-layer.md)? This is where those rules get enforced.

> **`<ExpenseInput>`** is the TypeScript type of the form's data, derived from the Zod
> schema (`type ExpenseInput = z.infer<typeof expenseInputSchema>`). One schema gives us
> *both* the runtime rules *and* the compile-time type — no duplication.

---

## Step 2: Connecting simple fields with `register`

The **Item** text box is a simple input, so it uses `register`:

```tsx
<TextField
  label="Item"
  fullWidth
  autoFocus
  error={Boolean(errors.item)}
  helperText={errors.item?.message ?? ' '}
  {...register('item')}
/>
```

Reading this:

- `{...register('item')}` — this one line wires the text box to the form field named
  `item`. (The `...` spreads several props — value, onChange, onBlur, a ref — onto the
  input at once.) Now React Hook Form tracks this box automatically.
- `error={Boolean(errors.item)}` — if there's a validation error for `item`, turn the box
  red.
- `helperText={errors.item?.message ?? ' '}` — show the error message under the box (or a
  blank space to keep the layout from jumping).

The **Amount** field is similar, with one twist:

```tsx
{...register('amount', { valueAsNumber: true })}
```

Browsers give input values as *text*, but our schema wants a *number*. `valueAsNumber:
true` tells the form to convert "4.50" (text) into `4.5` (a number) automatically.

---

## Step 3: Connecting complex fields with `Controller`

Some inputs aren't plain text boxes — like the MUI date picker or the category dropdown.
These need the `Controller` component, which bridges React Hook Form to any custom input.

Here's the **Category** dropdown:

```tsx
<Controller
  name="categoryId"
  control={control}
  render={({ field, fieldState }) => (
    <FormControl fullWidth error={Boolean(fieldState.error)}>
      <InputLabel id="expense-category-label">Category</InputLabel>
      <Select
        labelId="expense-category-label"
        label="Category"
        value={field.value ?? ''}
        onChange={field.onChange}
        onBlur={field.onBlur}
      >
        {categories.map((category) => (
          <MenuItem key={category.id} value={category.id}>
            {/* an icon + the category name */}
          </MenuItem>
        ))}
      </Select>
      <FormHelperText>{fieldState.error?.message ?? ' '}</FormHelperText>
    </FormControl>
  )}
/>
```

- `Controller` handles a field named `categoryId`, using `control`.
- `render={({ field, fieldState }) => ...}` — you provide the actual input. `field` gives
  you the current `value`, plus `onChange`/`onBlur` to report changes back to the form;
  `fieldState` gives you the error for this field.
- The dropdown is filled by looping over `categories` (loaded from the repository via
  `useCategories()` — see [Guide 6](./06-state-and-data-fetching.md)). Each `MenuItem`'s
  value is the category's **ID** — matching the foreign-key idea from
  [Guide 5](./05-the-data-layer.md).

The **Date** field works the same way, converting between the date picker's `Date` object
and the app's `"yyyy-MM-dd"` text format using helpers from `src/utils/date.ts`.

---

## Step 4: Validation — where Zod steps in

You don't call Zod directly here — `zodResolver` does it for you, automatically, every time
the form is submitted (and after that, as you fix fields). Recall the schema:

```ts
export const expenseInputSchema = z.object({
  item: z.string().trim().min(1).max(200),
  amount: z.number().positive().finite(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // ...
});
```

If you leave **Item** blank and hit submit:
1. `zodResolver` runs the schema and finds `item` fails `.min(1)`.
2. It records an error message on `errors.item`.
3. React Hook Form re-draws, so the Item box turns red and shows the message.
4. Your submit function is **not** called — invalid data never reaches the database.

This is the payoff of defining the schema once (in the model) and reusing it: the *same*
rules that describe valid data also power the form's error messages.

---

## Step 5: Submitting

The submit handler is wrapped by `handleSubmit`, so it only runs when validation passes:

```tsx
<form onSubmit={handleSubmit(onSubmit)} noValidate>
```

And `onSubmit` itself:

```ts
const onSubmit: SubmitHandler<ExpenseInput> = async (values) => {
  const payload: ExpenseInput = {
    item: values.item.trim(),
    amount: values.amount,
    date: values.date,
    categoryId: values.categoryId,
    paymentMethodId: values.paymentMethodId,
    notes: values.notes && values.notes.trim().length > 0 ? values.notes.trim() : undefined,
  };
  try {
    if (mode === 'edit' && initial) {
      await updateExpense.mutateAsync({ id: initial.id, patch: payload });
      notify({ message: 'Expense updated', severity: 'success' });
    } else {
      await createExpense.mutateAsync(payload);
      notify({ message: mode === 'duplicate' ? 'Expense duplicated' : 'Expense added', severity: 'success' });
    }
    onClose();
  } catch (error) {
    notify({ message: error instanceof Error ? error.message : 'Could not save expense', severity: 'error' });
  }
};
```

Reading this:

- `values` is the validated form data — guaranteed valid, because we got here.
- It builds a clean `payload` (trimming whitespace; turning empty notes into `undefined`).
- Depending on `mode`, it calls the **mutation** from [Guide 6](./06-state-and-data-fetching.md):
  `updateExpense.mutateAsync(...)` or `createExpense.mutateAsync(...)`. `mutateAsync`
  returns a Promise so we can `await` it and know when it's done.
- On success: show a green notification (`notify(...)`) and close the dialog (`onClose()`).
- On failure: show a red error notification. The `try/catch` keeps a database error from
  crashing the app.

Because those mutations invalidate the relevant queries, the table and dashboard refresh
themselves the moment the save succeeds. (That's the whole chain we'll trace end-to-end in
the next guide.)

---

## A couple of nice extra touches

- **Reset on open.** A `useEffect` re-fills the form each time the dialog opens, so editing
  one expense then adding another doesn't leak old values:

  ```ts
  useEffect(() => {
    if (open) reset(buildDefaults(mode, initial, defaultCategoryId, defaultPaymentMethodId));
  }, [open, mode, initial, defaultCategoryId, defaultPaymentMethodId, reset]);
  ```

- **Guard rail.** If you haven't created any categories or payment methods yet, the form
  can't work — so it shows a friendly message with links to set those up first, instead of
  a broken dropdown (`missingSetup` in the same file).

- **Server-side style errors.** The Category form (`CategoryFormDialog.tsx`) shows how to
  surface an error that only the database can detect — a duplicate name — by catching a
  `DuplicateError` and calling `setError('name', ...)` to attach it to the field.

---

## ✅ What you learned

- Forms must track values, validate them, show errors, and submit — the app uses **React
  Hook Form** (tracking) + **Zod** (validation), joined by **`zodResolver`**.
- **Controlled inputs** mean your code owns each field's value; `register` wires up simple
  inputs, and `Controller` wires up complex ones (dropdowns, date picker).
- The **same Zod schema** from the model powers both the TypeScript type and the runtime
  validation; invalid data never reaches your submit function.
- On submit, the handler calls a **mutation** (`mutateAsync`), shows a success/error
  notification, and closes — and the rest of the app refreshes automatically.

➡️ **Next:** [Guide 8: Adding an expense, end-to-end](./08-feature-walkthrough-adding-an-expense.md)
— the capstone that connects everything you've learned so far.
