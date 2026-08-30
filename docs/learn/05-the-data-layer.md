# 5. The Data Layer 🟡

This is the **heart of the app**, and honestly the most important guide in the whole set.
If you understand this, everything else clicks into place. We'll go slowly.

The data layer answers three questions:

1. **What does the data look like?** → *models*
2. **Where is it stored?** → *IndexedDB, via Dexie*
3. **How does the app read and write it safely?** → *the repository pattern*

Let's take them one at a time.

---

## Part 1: Models — the shape of your data

A **model** is a description of what a piece of data looks like: its fields and the *type*
of each field. In TypeScript, we write a model as an **interface**.

> **Interface** = a contract describing the shape of an object: which fields it has and
> what type each one is. It's just a description — it holds no data itself.

Here's the Expense model (`src/models/expense.ts`):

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
  // When true the expense is kept as a record but left out of every aggregate
  // (Analytics, Dashboard, Item Grid). Absent means counted.
  excludeFromAnalysis?: boolean;
}
```

Reading this:

- `item: string` — the thing you bought, as text ("Coffee").
- `amount: number` — how much, as a number (`4.5`).
- `date: string` — the date, stored as text in the format `2026-07-22` (year-month-day).
  Storing dates as this exact text format is a deliberate trick: text like this sorts
  correctly and compares easily (`"2026-01" < "2026-07"`).
- `categoryId: ID` and `paymentMethodId: ID` — these don't store the category *name*; they
  store the category's unique **ID**. This is called a **foreign key** — a reference that
  points to another record. (Why? So if you rename "Food" to "Dining", every expense still
  points to the same category. More on this below.)
- `qty?: number` and `unit?: string` — the `?` means **optional**. Together they record
  "2 kg" or "3 pack".
- `store?: string` — where you bought it ("Publix"). Just free text.
- `notes?: string` — anything else you want to remember.
- `excludeFromAnalysis?: boolean` — see the box below; this is how a record can exist
  without affecting your totals.
- `extends BaseEntity` — it also gets the fields from `BaseEntity` (`src/models/common.ts`):

```ts
export interface BaseEntity {
  id: ID;
  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms
}
```

So every expense also has a unique `id`, plus `createdAt`/`updatedAt` timestamps
(stored as "epoch milliseconds" — the number of milliseconds since 1 Jan 1970, a standard
way computers represent time).

### The rules: Zod schemas

Right below the interface, the same file defines a **schema** — the *rules* for valid
input, using Zod:

```ts
export const expenseInputSchema = z.object({
  item: z.string().trim().min(1).max(200),
  categoryId: z.string().min(1),
  amount: z.number().positive().finite(),
  qty: z.number().positive().finite().optional(),
  unit: z.string().trim().max(20).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethodId: z.string().min(1),
  store: z.string().trim().max(120).optional(),
  notes: z.string().max(1000).optional(),
  excludeFromAnalysis: z.boolean().optional(),
});
```

The interface describes the *shape*; the schema describes what counts as *valid*: `item`
must be 1–200 characters, `amount` must be positive, `date` must match the
`YYYY-MM-DD` pattern, and so on. Forms use this schema to check your input before saving
(see [Guide 7](./07-forms-and-validation.md)).

> **Interface vs schema, in one line:** the interface is checked by TypeScript *while you
> write code*; the schema is checked by Zod *while the app runs*, on real user input.

### A tiny function with a big job: `isIncludedInAnalysis`

Right below the schema sits a three-line function:

```ts
export const isIncludedInAnalysis = (expense: Expense): boolean =>
  expense.excludeFromAnalysis !== true;
```

Some transactions should be *recorded* but not *counted* — money you got reimbursed, a
transfer between your own accounts, a freak one-off that would ruin your averages. Turning
off "Include in analysis" in the form sets `excludeFromAnalysis: true`, and everything that
computes a total checks this function first.

Why a function instead of writing `expense.excludeFromAnalysis !== true` in five places?
Because the rule now has exactly **one** definition. Note the `!== true` rather than a
plain `!`: the field is optional, so an old expense saved before the feature existed has
`undefined` there — and `undefined !== true`, which correctly means "counted." Guide 14
follows this flag through the whole app.

The app has four main models: **Expense**, **Category**, **PaymentMethod**, and
**AppSettings** (all in `src/models/`). They relate like this:

```mermaid
erDiagram
    CATEGORY ||--o{ EXPENSE : "categorises"
    PAYMENT_METHOD ||--o{ EXPENSE : "pays for"
    EXPENSE {
        string id
        string item
        number amount
        number qty
        string unit
        string date
        string store
        boolean excludeFromAnalysis
        string categoryId
        string paymentMethodId
    }
    CATEGORY {
        string id
        string name
        string color
        string icon
    }
    PAYMENT_METHOD {
        string id
        string name
        string icon
    }
```

Each expense points to exactly one category and one payment method (by their IDs).

> **Why isn't `store` its own box in that diagram?** Because it doesn't need to be. A
> category has a color, an icon and a sort order — real configuration, so it deserves its
> own table. A store is just a name. Making it an entity would mean a table, a repository, a
> settings screen and a "you can't delete a store that's in use" rule, for no benefit. When
> the app needs the *list* of stores (for the autocomplete and the Analytics filter), it
> asks `suggestValues()`, which reads the distinct store names straight off your expenses.
>
> "Should this be an entity or a plain field?" is a question you'll face constantly. The
> test that works: *does it have properties of its own that someone would want to edit?*

---

## Part 2: IndexedDB and Dexie — the browser's database

Your data has to be *stored* somewhere. As we saw in [Guide 1](./01-what-is-this-app.md),
it's stored in **IndexedDB** — a database built into your browser.

> **Database** = an organized store of data you can save to, read from, search, and sort —
> that survives even after you close the tab.

IndexedDB's built-in controls are awkward to use directly, so the app uses **Dexie**, a
friendly wrapper. Here's the entire database definition (`src/storage/db.ts`):

```ts
export class AppDatabase extends Dexie {
  declare expenses: Table<Expense, string>;
  declare categories: Table<Category, string>;
  declare paymentMethods: Table<PaymentMethod, string>;
  declare settings: Table<AppSettings, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      expenses:
        '&id, date, categoryId, paymentMethodId, amount, createdAt, [date+categoryId], [date+paymentMethodId]',
      categories: '&id, &nameLower, sortOrder, createdAt',
      paymentMethods: '&id, &nameLower, sortOrder, createdAt',
      settings: '&id',
    });
    this.on('populate', () => seedDatabase(this));
  }
}

export const db = new AppDatabase();
```

Let's decode it:

- The database has four **tables** (Dexie calls them tables; think of each as a spreadsheet
  of one kind of record): `expenses`, `categories`, `paymentMethods`, `settings`.
- `this.version(1).stores({...})` describes each table's **indexes**.

> **Index** = a pre-sorted "quick lookup" list the database keeps so it can find or sort
> records fast, without scanning everything. Like the index at the back of a book: instead
> of reading every page to find "cats," you check the index.

- In `'&id, date, categoryId, ...'`:
  - `&id` — `id` is the **primary key** (the unique identifier). The `&` means "must be
    unique — no two rows can share it."
  - `date`, `categoryId`, `amount`, `createdAt` — extra indexes so the app can quickly
    filter by date, category, etc.
  - `[date+categoryId]` — a **compound index** (two fields together), for queries that
    filter by date *and* category at once.
  - `&nameLower` on categories — a unique index on the lowercased name, which is how the
    app prevents two categories with the same name (ignoring capitalization).
- `this.on('populate', ...)` — a one-time hook: the first time the database is ever
  created, it runs `seedDatabase` to add the starter data.
- `export const db = new AppDatabase();` — creates the single, shared database object the
  whole app uses.

### Wait — where are `qty`, `unit`, `store` and `excludeFromAnalysis`?

Look carefully: those four fields are on the `Expense` model but **not** in the
`stores({...})` list. That's not a bug, and it's worth understanding.

The list in `stores({...})` isn't the list of *columns* — it's the list of **indexes**.
Dexie happily saves whatever properties an object has. You only name a field there if you
want the database to find or sort by it quickly. So adding `store` to the app needed no
database change at all, which is why this schema is still on `version(1)`.

The trade-off: filtering by store can't use an index. Instead the code narrows by `date`
(which *is* indexed) and then checks the remaining rows in plain JavaScript. For a personal
tracker that's completely fine. If you ever wanted an index on `store`, you'd bump
`this.version(1)` to `this.version(2)` and describe the new indexes — that's a **migration**,
and Dexie would apply it the next time the app opened.

### Seeding the starter data

The first time you open the app, the database is empty. That's a poor first experience —
you'd have no categories to pick from. So the app **seeds** it with defaults.

`src/storage/seed.ts` has two functions:

- `seedDatabase(...)` — runs via the `populate` hook, adding the 15 default categories, 9
  payment methods, and default settings.
- `ensureSeeded(...)` — a safety net called at startup (remember `main.tsx` from
  [Guide 4](./04-how-the-app-starts.md)). It checks whether each table is empty and only
  fills what's missing:

```ts
export async function ensureSeeded(database: AppDatabase = db): Promise<void> {
  await database.transaction('rw', /* tables */, async () => {
    const categoryCount = await database.categories.count();
    if (categoryCount === 0) {
      await database.categories.bulkAdd(buildDefaultCategories(now));
    }
    // ...same idea for payment methods and settings
  });
}
```

It's **idempotent** — a fancy word meaning "safe to run many times; running it again
changes nothing." If categories already exist, it leaves them alone. The defaults
themselves live in `src/constants/defaults.ts` (Food, Groceries, Utilities, …).

> **`await` and `transaction`?** Database work takes time, so these functions are
> **async** and use `await` to wait for each step (more on async in
> [Guide 6](./06-state-and-data-fetching.md)). A **transaction** groups several database
> operations so they all succeed together or all fail together — no half-finished mess.

---

## Part 3: The repository pattern — the librarian 📚

Here's the most important design idea in the app. **The UI never talks to the database
directly.** Instead, it goes through a **repository**.

### The librarian analogy

Imagine a library. You (the UI) want a book (some data). You *don't* wander into the
back-room archives and rummage through the shelves yourself. You go to the **librarian**
(the repository) and say "please get me the book on expenses from July." The librarian
knows exactly where and how the books are stored, fetches it, and hands it to you.

Why is this better?

- **You don't need to know how the archive works.** Maybe the books are on shelves today
  and in a digital vault tomorrow — you still just ask the librarian. Your request never
  changes.
- **The librarian enforces rules.** ("You can't remove a book that's referenced by
  another." "No two books with the same title.")

In code terms: the repository hides *how* data is stored. The UI only knows *what* it can
ask for.

### The contract (interface)

Every repository first declares *what it can do*, as an interface. There's a shared base
(`src/repositories/types.ts`):

```ts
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
```

**CRUD** stands for **C**reate, **R**ead, **U**pdate, **D**elete — the four basic things
you do with data. Every entity supports these. The `ExpenseRepository`
(`src/repositories/ExpenseRepository.ts`) extends this base with expense-specific abilities
like searching and filtering:

```ts
export interface ExpenseRepository extends CrudRepository<Expense, CreateExpense, UpdateExpense> {
  query(q: ExpenseQuery): Promise<ExpenseQueryResult>;
  getByDateRange(from: string, to: string): Promise<Expense[]>;
  countByCategory(categoryId: ID): Promise<number>;
  countByPaymentMethod(paymentMethodId: ID): Promise<number>;
  suggestValues(): Promise<ExpenseSuggestions>;   // { items, stores }
}
```

Notice: **this file contains no database code at all.** It's purely a description of *what*
an expense repository must be able to do — the contract.

Each method exists because a screen needed it:

- `query(...)` — the Expenses table: filter, sort, and one page at a time.
- `getByDateRange(...)` — the Item Grid, which wants every expense in the visible week.
- `countByCategory(...)` / `countByPaymentMethod(...)` — the "you can't delete a category
  that's still in use" guard.
- `suggestValues()` — the item and store autocompletes, and the Analytics store filter.

There's a fifth repository too, `AnalyticsRepository`, whose whole job is answering
chart-shaped questions ("totals by category", "spend per week"). It gets its own guide
([Guide 10](./10-charts-and-analytics.md)).

> **`Promise<...>`?** A **Promise** is a placeholder for a value that isn't ready yet.
> Because talking to the database takes time, these methods return a Promise — "I'll give
> you the expenses in a moment." You wait for it with `await`. See
> [Guide 6](./06-state-and-data-fetching.md).

### The implementation (the actual librarian)

The *real* librarian who knows the Dexie database lives in `src/repositories/dexie/`. Here
are a few methods from `DexieExpenseRepository.ts`:

```ts
export class DexieExpenseRepository implements ExpenseRepository {
  constructor(database: AppDatabase) {
    this.db = database;
  }

  getAll(): Promise<Expense[]> {
    return this.db.expenses.toArray();
  }

  async create(input: CreateExpense): Promise<Expense> {
    const now = Date.now();
    const entity = this.toEntity(input, now);   // add id + timestamps
    await this.db.expenses.add(entity);
    return entity;
  }

  countByCategory(categoryId: ID): Promise<number> {
    return this.db.expenses.where('categoryId').equals(categoryId).count();
  }
}
```

- `implements ExpenseRepository` — a promise to TypeScript: "this class provides everything
  the contract requires." If a method is missing, TypeScript complains.
- `this.db.expenses.toArray()` — Dexie code that reads all expenses.
- `create(...)` adds an `id` and timestamps, then writes to the database.
- `countByCategory` uses an index to count matching rows quickly.

The category repository's `create` even enforces a rule — no duplicate names
(`DexieCategoryRepository.ts`):

```ts
if (await this.existsByName(name)) {
  throw new DuplicateError(`Category "${name}" already exists`);
}
```

That's the "librarian enforcing rules" idea in action.

### Bundling them together

`src/repositories/index.ts` gathers all the repositories into one object:

```ts
export interface Repositories {
  expenses: ExpenseRepository;
  categories: CategoryRepository;
  paymentMethods: PaymentMethodRepository;
  settings: SettingsRepository;
  analytics: AnalyticsRepository;
}

export const repositories: Repositories = createDexieRepositories(db);
```

So `repositories.expenses.getAll()` reads all expenses, `repositories.categories.create(...)`
adds a category, and so on. This `repositories` object is what gets "piped in" through the
`RepositoryProvider` you met in [Guide 4](./04-how-the-app-starts.md), and components grab
it via the `useRepositories()` hook.

---

## The layers, top to bottom

```mermaid
flowchart TD
    UI["UI — pages & components<br/>(features/, components/)"]
    HOOKS["Hooks — useRepositories, useExpenses, …<br/>(the glue)"]
    REPO_I["Repository interfaces (the contract)<br/>ExpenseRepository, CategoryRepository, …"]
    REPO_D["Dexie repositories (the real librarian)<br/>DexieExpenseRepository, …"]
    DB["Storage — the IndexedDB database<br/>(storage/db.ts)"]

    UI --> HOOKS --> REPO_I -. "fulfilled by" .-> REPO_D --> DB
```

**The golden rule:** UI code depends only on the *interface* (the contract), never on the
Dexie code or the database directly. The single exception is `main.tsx`, which calls
`ensureSeeded()` once at startup.

---

## Why go to all this trouble? The "swap the backend later" idea

Because the UI only knows the *contract*, you could completely change *how* data is stored
without touching a single screen.

Imagine one day you want your expenses to sync to a real server on the internet. You'd:

1. Write a new class, say `RestExpenseRepository`, that `implements ExpenseRepository` but
   uses network requests instead of Dexie.
2. Do the same for the other repositories and bundle them into a `Repositories` object.
3. Pass that object into `AppProviders`.

That's it. Every page, hook, and component keeps working unchanged, because they only ever
depended on the contract — "give me all expenses" — not on *how* it's fulfilled. This is
the big payoff of the repository pattern: **the app is not welded to IndexedDB.**

---

## ✅ What you learned

- A **model** (a TypeScript `interface`) describes the *shape* of data; a **Zod schema**
  describes the *rules* for valid data. Expenses reference categories/payment methods by
  **ID** (a foreign key), but keep simple things like `store`, `qty` and `unit` as plain
  fields.
- Data lives in the browser's **IndexedDB**, wrapped by **Dexie**, which defines **tables**
  and **indexes** (`storage/db.ts`). The database is **seeded** with defaults on first run.
  Listing a field in `stores({...})` **indexes** it — unlisted fields are still saved.
- The **repository pattern** is the librarian: the UI asks a repository for data and never
  touches the database itself. Each repository has an **interface** (the contract) and a
  **Dexie implementation** (the real work).
- This separation makes the storage **swappable** — you could move to a real server later
  without changing any UI code.

➡️ **Next:** [Guide 6: State & data fetching](./06-state-and-data-fetching.md) — how
components actually *get* this data onto the screen and keep it fresh.
