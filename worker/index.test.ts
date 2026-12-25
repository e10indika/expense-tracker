// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { hash, randomToken } from './auth';
import type { Env } from './types';

// Exercise the actual migration and SQL against SQLite, including atomic batch
// rollback and FK constraints, rather than mocking database answers.
function sqliteBinding(sqlite: DatabaseSync) {
  function prepare(sql: string) {
    let values: (string | number | null)[] = [];
    const query = {
      bind(...input: (string | number | null)[]) {
        values = input;
        return query;
      },
      async first() {
        return sqlite.prepare(sql).get(...values) ?? null;
      },
      async all() {
        return { results: sqlite.prepare(sql).all(...values), success: true, meta: {} };
      },
      async run() {
        const result = sqlite.prepare(sql).run(...values);
        return { success: true, results: [], meta: { changes: Number(result.changes) } };
      },
      async execute() {
        return /^SELECT/i.test(sql) ? query.all() : query.run();
      },
    };
    return query;
  }
  return {
    prepare,
    async batch(statements: ReturnType<typeof prepare>[]) {
      sqlite.exec('BEGIN');
      try {
        const result = [];
        for (const statement of statements) result.push(await statement.execute());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

let sqlite: DatabaseSync;
let env: Env;
let token: string;
async function request(path: string, method = 'GET', body?: unknown, version?: number) {
  return worker.fetch(
    new Request(`https://tracker.example/api/v1/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Origin: 'https://app.example',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(version === undefined ? {} : { 'If-Match': String(version) }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
}
async function expenseInput() {
  const categories = await (await request('categories')).json();
  const methods = await (await request('payment-methods')).json();
  return {
    item: 'Café ☕',
    date: '2026-12-24',
    amount: 12.25,
    categoryId: categories[0].id,
    paymentMethodId: methods[0].id,
  };
}

beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  sqlite.exec(readFileSync(new URL('./migrations/0001_initial.sql', import.meta.url), 'utf8'));
  env = {
    DB: sqliteBinding(sqlite) as unknown as D1Database,
    APP_URL: 'https://app.example/expense-tracker/',
    ALLOWED_GITHUB_ID: '123',
    GITHUB_CLIENT_ID: 'client',
    GITHUB_CLIENT_SECRET: 'secret',
    BACKUP_REPOSITORY: 'owner/private-backups',
    BACKUP_GITHUB_TOKEN: 'backup-secret',
  };
  token = randomToken();
  await env.DB.prepare('INSERT INTO sessions(token_hash, expires_at) VALUES(?, ?)')
    .bind(await hash(token), Date.now() + 100_000)
    .run();
});
afterEach(() => {
  sqlite.close();
  vi.unstubAllGlobals();
});

describe('authenticated database API', () => {
  it('rejects missing, expired, and revoked sessions before reading expenses', async () => {
    const saved = token;
    token = '';
    expect((await request('expenses')).status).toBe(401);
    token = saved;
    await env.DB.prepare('UPDATE sessions SET expires_at=0').run();
    expect((await request('expenses')).status).toBe(401);
    await env.DB.prepare('UPDATE sessions SET expires_at=?')
      .bind(Date.now() + 100_000)
      .run();
    expect((await request('session', 'DELETE')).status).toBe(200);
    expect((await request('snapshot')).status).toBe(401);
  });
  it('rejects untrusted origins and never permits wildcard CORS', async () => {
    const response = await worker.fetch(
      new Request('https://tracker.example/api/v1/expenses', {
        headers: { Origin: 'https://evil.example' },
      }),
      env,
    );
    expect(response.status).toBe(403);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    const good = await request('session');
    expect(good.headers.get('Access-Control-Allow-Origin')).toBe('https://app.example');
    expect(good.headers.get('Cache-Control')).toBe('no-store');
  });
  it('persists records and rejects invalid input and dangling references', async () => {
    const input = await expenseInput();
    const result = await request('expenses', 'POST', input);
    expect(result.status).toBe(201);
    const expense = await result.json();
    expect(await (await request(`expenses/${expense.id}`)).json()).toMatchObject(input);
    expect((await request('expenses', 'POST', { ...input, amount: -1 })).status).toBe(422);
    expect((await request('expenses', 'POST', { ...input, date: '2026-02-30' })).status).toBe(422);
    expect((await request('expenses', 'POST', { ...input, categoryId: 'missing' })).status).toBe(
      409,
    );
    expect((await request(`categories/${input.categoryId}`, 'DELETE')).status).toBe(409);
    expect((await (await request('expenses')).json()).length).toBe(1);
  });
  it('rejects stale edits and preserves identity and timestamps', async () => {
    const expense = await (await request('expenses', 'POST', await expenseInput())).json();
    expect(
      (await request(`expenses/${expense.id}`, 'PATCH', { amount: 20 }, expense.updatedAt)).status,
    ).toBe(200);
    expect(
      (await request(`expenses/${expense.id}`, 'PATCH', { amount: 30 }, expense.updatedAt)).status,
    ).toBe(409);
    expect(await (await request(`expenses/${expense.id}`)).json()).toMatchObject({
      amount: 20,
      id: expense.id,
      createdAt: expense.createdAt,
    });
    expect(
      (await request(`expenses/${expense.id}`, 'PATCH', { id: 'replace' }, expense.updatedAt))
        .status,
    ).toBe(422);
  });
  it('prevents duplicate names, including duplicates in an atomic bulk write', async () => {
    const name = { name: 'Custom', color: '#123456', icon: 'category' };
    expect((await request('categories', 'POST', [name, { ...name, name: 'CUSTOM' }])).status).toBe(
      409,
    );
    expect(
      (await (await request('categories')).json()).some(
        (c: { name: string }) => c.name === 'Custom',
      ),
    ).toBe(false);
  });
  it('round trips a complete backup and rejects malformed restores without data loss', async () => {
    await request('expenses', 'POST', await expenseInput());
    const snapshot = await (await request('snapshot')).json();
    expect((await request('snapshot', 'PUT', { ...snapshot, version: 2 })).status).toBe(422);
    expect(
      (
        await request('snapshot', 'PUT', {
          ...snapshot,
          expenses: [{ ...snapshot.expenses[0], categoryId: 'missing' }],
        })
      ).status,
    ).toBe(422);
    const duplicated = {
      ...snapshot,
      categories: [...snapshot.categories, { ...snapshot.categories[0], id: 'different' }],
    };
    expect((await request('snapshot', 'PUT', duplicated)).status).toBe(422);
    expect((await (await request('expenses')).json()).length).toBe(1);
    await request('expenses', 'DELETE');
    expect((await request('snapshot', 'PUT', snapshot)).status).toBe(200);
    expect(await (await request('expenses')).json()).toEqual(snapshot.expenses);
    expect(await (await request('settings')).json()).toEqual(snapshot.settings);
  });
  it('clears optional expense fields without changing required values', async () => {
    const expense = await (
      await request('expenses', 'POST', {
        ...(await expenseInput()),
        qty: 2,
        unit: 'kg',
        store: 'Shop',
        notes: 'Note',
      })
    ).json();
    const response = await request(
      `expenses/${expense.id}`,
      'PATCH',
      { qty: null, unit: null, store: null, notes: null },
      expense.updatedAt,
    );
    expect(response.status).toBe(200);
    const updated = await response.json();
    expect(updated.item).toBe(expense.item);
    for (const key of ['qty', 'unit', 'store', 'notes']) expect(updated).not.toHaveProperty(key);
  });
  it('rolls back every table when a database error occurs during restore', async () => {
    await request('expenses', 'POST', await expenseInput());
    const backup = await (await request('snapshot')).json();
    sqlite.exec(
      "CREATE TRIGGER reject_import BEFORE INSERT ON expenses WHEN json_extract(NEW.data, '$.amount')=9999 BEGIN SELECT RAISE(ABORT, 'simulated restore failure'); END",
    );
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      (
        await request('snapshot', 'PUT', {
          ...backup,
          expenses: [{ ...backup.expenses[0], amount: 9999 }],
        })
      ).status,
    ).toBe(500);
    quiet.mockRestore();
    expect(await (await request('expenses')).json()).toEqual(backup.expenses);
    expect(await (await request('categories')).json()).toEqual(backup.categories);
    expect(await (await request('settings')).json()).toEqual(backup.settings);
  });
  it('rejects invalid default settings and clears defaults when deleting unused categories', async () => {
    const categories = await (await request('categories')).json();
    const settings = await (await request('settings')).json();
    expect(
      (await request('settings', 'PATCH', { defaultCategoryId: 'missing' }, settings.updatedAt))
        .status,
    ).toBe(422);
    expect(
      (
        await request(
          'settings',
          'PATCH',
          { defaultCategoryId: categories[0].id },
          settings.updatedAt,
        )
      ).status,
    ).toBe(200);
    expect((await request(`categories/${categories[0].id}`, 'DELETE')).status).toBe(200);
    expect((await (await request('settings')).json()).defaultCategoryId).toBeNull();
  });
});

describe('GitHub sign-in', () => {
  it('uses state and PKCE and restricts access to the configured numeric owner ID', async () => {
    const login = await worker.fetch(new Request('https://tracker.example/auth/login'), env);
    const target = new URL(login.headers.get('Location')!);
    expect(target.searchParams.get('code_challenge_method')).toBe('S256');
    const cookie = login.headers.get('Set-Cookie')!.split(';')[0];
    const callback = `https://tracker.example/auth/callback?state=${target.searchParams.get('state')}&code=code`;
    expect((await worker.fetch(new Request(callback), env)).status).toBe(400);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ access_token: 'github-token' }))
        .mockResolvedValueOnce(Response.json({ id: 999 })),
    );
    expect(
      (await worker.fetch(new Request(callback, { headers: { Cookie: cookie } }), env)).status,
    ).toBe(403);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ access_token: 'github-token' }))
        .mockResolvedValueOnce(Response.json({ id: 123 })),
    );
    const response = await worker.fetch(
      new Request(callback, { headers: { Cookie: cookie } }),
      env,
    );
    expect(response.status).toBe(302);
    const redirect = new URL(response.headers.get('Location')!);
    expect(redirect.origin).toBe('https://app.example');
    token = new URLSearchParams(redirect.hash.slice(1)).get('session')!;
    expect((await request('session')).status).toBe(200);
    expect(
      sqlite
        .prepare('SELECT token_hash FROM sessions')
        .all()
        .some((s) => s.token_hash === token),
    ).toBe(false);
  });
});

describe('private GitHub backups', () => {
  it('refuses to upload financial data to a public repository and reports the failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ private: false }));
    vi.stubGlobal('fetch', fetchMock);
    expect((await request('backups', 'POST')).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((await (await request('backups/status')).json()).last_error).toContain('private');
  });
  it('backs up Unicode records in a format that the restore endpoint accepts', async () => {
    await request('expenses', 'POST', await expenseInput());
    let uploaded: Record<string, unknown>;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (!url.includes('/contents/')) return Response.json({ private: true });
        if (init?.method !== 'PUT') return new Response(null, { status: 404 });
        uploaded = JSON.parse(String(init.body));
        return Response.json({ content: { sha: 'sha' } });
      }),
    );
    expect((await request('backups', 'POST')).status).toBe(200);
    const backup = JSON.parse(Buffer.from(uploaded!.content as string, 'base64').toString('utf8'));
    expect(backup.expenses[0].item).toBe('Café ☕');
    await request('expenses', 'DELETE');
    expect((await request('snapshot', 'PUT', backup)).status).toBe(200);
    expect((await (await request('expenses')).json())[0].item).toBe('Café ☕');
    expect((await (await request('backups/status')).json()).last_success).toBeTruthy();
  });
});
