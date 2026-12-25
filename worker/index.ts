import { z } from 'zod';
import { authRoute, requireSession } from './auth';
import { backupToGitHub } from './backup';
import {
  idSchema,
  initialize,
  insertRows,
  jsonBody,
  patchSchemas,
  readRows,
  restore,
  schemas,
  settingsSchema,
  snapshot,
  tables,
} from './data';
import type { Resource } from './data';
import { DEFAULT_SETTINGS } from '../src/models/settings';
import type { Env } from './types';
import { HttpError } from './types';

const json = (data: unknown, status = 200) => Response.json(data ?? null, { status });

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/auth/')) return authRoute(request, env);
  const sessionHash = await requireSession(request, env);
  const path = url.pathname.replace(/^\/api\/v1\//, '');
  const method = request.method;
  if (path === 'session' && method === 'GET') return json({ authenticated: true });
  if (path === 'session' && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(sessionHash).run();
    return json(null);
  }
  await initialize(env);
  if (path === 'backups/status' && method === 'GET') {
    return json(
      (await env.DB.prepare(
        'SELECT last_success, last_error FROM backup_status WHERE id=1',
      ).first()) ?? { last_success: null, last_error: null },
    );
  }
  if (path === 'backups' && method === 'POST') {
    try {
      await backupToGitHub(env);
    } catch {
      throw new HttpError(502, 'Backup failed. Check backup status for details.');
    }
    return json({ success: true });
  }
  if (path === 'snapshot' && method === 'GET') return json(await snapshot(env));
  if (path === 'snapshot' && method === 'PUT') {
    await restore(env, await jsonBody(request));
    return json({ success: true });
  }
  if (path === 'settings') {
    const current = (await readRows<Record<string, unknown>>(env, 'settings'))[0];
    if (method === 'GET') return json(current);
    if (method === 'PATCH' || method === 'DELETE') {
      const patch =
        method === 'DELETE'
          ? DEFAULT_SETTINGS
          : settingsSchema.partial().parse(await jsonBody(request));
      const updated: Record<string, unknown> = {
        ...current,
        ...patch,
        id: 'app-settings',
        updatedAt: Math.max(Date.now(), Number(current.updatedAt) + 1),
      };
      // Check references for settings too (expense references are enforced by D1).
      for (const [key, table] of [
        ['defaultCategoryId', 'categories'],
        ['defaultPaymentMethodId', 'payment_methods'],
      ]) {
        if (
          updated[key] &&
          !(await env.DB.prepare(`SELECT id FROM ${table} WHERE id=?`).bind(updated[key]).first())
        ) {
          throw new HttpError(422, 'The selected default no longer exists.');
        }
      }
      if (request.headers.get('If-Match') !== String(current.updatedAt))
        throw new HttpError(409, 'Settings changed. Refresh and try again.');
      const result = await env.DB.prepare('UPDATE settings SET data=? WHERE id=? AND data=?')
        .bind(JSON.stringify(updated), 'app-settings', JSON.stringify(current))
        .run();
      if (!result.meta.changes)
        throw new HttpError(409, 'Settings changed on another device. Refresh and try again.');
      return json(updated);
    }
  }
  const [resource, rawId, extra] = path.split('/');
  if (!(resource in tables) || !Object.hasOwn(tables, resource) || extra)
    throw new HttpError(404, 'Not found');
  const name = resource as Resource;
  const table = tables[name];
  const schema = schemas[name];
  const id = rawId ? idSchema.parse(decodeURIComponent(rawId)) : undefined;
  if (method === 'GET') {
    if (!id) return json(await readRows(env, table));
    const row = await env.DB.prepare(`SELECT data FROM ${table} WHERE id=?`)
      .bind(id)
      .first<{ data: string }>();
    return json(row ? JSON.parse(row.data) : null);
  }
  if (method === 'DELETE') {
    // Foreign keys prevent deleting any category/payment method still in use.
    const statements = [];
    if (name !== 'expenses') {
      const key = name === 'categories' ? 'defaultCategoryId' : 'defaultPaymentMethodId';
      statements.push(
        env.DB.prepare(
          `UPDATE settings SET data=json_set(data, '$.${key}', NULL)
        WHERE (? IS NULL OR json_extract(data, '$.${key}')=?)`,
        ).bind(id ?? null, id ?? null),
      );
    }
    statements.push(
      id
        ? env.DB.prepare(`DELETE FROM ${table} WHERE id=?`).bind(id)
        : env.DB.prepare(`DELETE FROM ${table}`),
    );
    await env.DB.batch(statements);
    return json(null);
  }
  if (method === 'POST' && !id) {
    const body = await jsonBody(request);
    const inputs = Array.isArray(body)
      ? z.array(schema).min(1).max(1000).parse(body)
      : [schema.parse(body)];
    const now = Date.now();
    const created = inputs.map((input, i) => ({
      ...input,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      ...('name' in input
        ? { nameLower: input.name.toLowerCase(), isDefault: false, sortOrder: now + i }
        : {}),
    }));
    await env.DB.batch(insertRows(env, table, created));
    return json(Array.isArray(body) ? created : created[0], 201);
  }
  if (method === 'PATCH' && id) {
    const row = await env.DB.prepare(`SELECT data FROM ${table} WHERE id=?`)
      .bind(id)
      .first<{ data: string }>();
    if (!row) throw new HttpError(404, 'Record not found.');
    const current = JSON.parse(row.data);
    const patch = patchSchemas[name].parse(await jsonBody(request));
    if (request.headers.get('If-Match') !== String(current.updatedAt))
      throw new HttpError(409, 'Record changed. Refresh and try again.');
    const updated = {
      ...current,
      ...patch,
      updatedAt: Math.max(Date.now(), current.updatedAt + 1),
    };
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) delete updated[key];
    }
    if ('name' in patch) updated.nameLower = patch.name?.toLowerCase();
    const result = await env.DB.prepare(`UPDATE ${table} SET data=? WHERE id=? AND data=?`)
      .bind(JSON.stringify(updated), id, row.data)
      .run();
    if (!result.meta.changes)
      throw new HttpError(409, 'Record changed on another device. Refresh and try again.');
    return json(updated);
  }
  throw new HttpError(405, 'Method not allowed.');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const allowedOrigin = new URL(env.APP_URL).origin;
    let response: Response;
    try {
      if (origin && origin !== allowedOrigin) throw new HttpError(403, 'Origin is not allowed.');
      response =
        request.method === 'OPTIONS'
          ? new Response(null, { status: 204 })
          : await route(request, env);
    } catch (error) {
      if (error instanceof HttpError) response = json({ error: error.message }, error.status);
      else if (error instanceof z.ZodError)
        response = json(
          { error: 'Invalid input.', details: error.issues.map((i) => i.message) },
          422,
        );
      else if (error instanceof Error && /UNIQUE constraint/.test(error.message))
        response = json({ error: 'A record with that name or ID already exists.' }, 409);
      else if (error instanceof Error && /FOREIGN KEY constraint/.test(error.message))
        response = json({ error: 'A category or payment method is missing or still in use.' }, 409);
      else {
        // Do not log SQL bindings, request bodies, tokens, or financial records.
        console.error('Expense API request failed', request.method, new URL(request.url).pathname);
        response = json(
          { error: 'The database request failed. Your changes have not been confirmed saved.' },
          500,
        );
      }
    }
    const headers = new Headers(response.headers);
    if (origin === allowedOrigin) {
      headers.set('Access-Control-Allow-Origin', allowedOrigin);
      headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, If-Match');
    }
    headers.set('Vary', 'Origin');
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'no-referrer');
    return new Response(response.body, { status: response.status, headers });
  },
  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    // A failed cron is marked failed by Cloudflare and recorded in backup_status.
    await initialize(env);
    await backupToGitHub(env);
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()).run();
  },
};
