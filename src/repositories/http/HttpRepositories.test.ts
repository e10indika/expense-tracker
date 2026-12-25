import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttpRepositories } from './HttpRepositories';
import { apiRequest, forgetSession, sessionToken } from './client';
import { defaultBackup } from '@/storage/defaultBackup';
import { importBackupFromJson } from '@/services/importService';

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('cloud repositories', () => {
  it('waits for server confirmation and does not fall back to browser writes', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);
    const repos = createHttpRepositories();
    await expect(
      repos.expenses.create({
        item: 'Test',
        amount: 1,
        date: '2026-12-24',
        categoryId: 'c',
        paymentMethodId: 'p',
      }),
    ).rejects.toThrow('not confirmed saved');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('passes the last read version to reject stale edits', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json([{ id: 'e', updatedAt: 12 }]))
      .mockResolvedValueOnce(Response.json({ id: 'e', updatedAt: 13, amount: 4 }));
    vi.stubGlobal('fetch', fetchMock);
    const repos = createHttpRepositories();
    await repos.expenses.getAll();
    await repos.expenses.update('e', { amount: 4 });
    expect(fetchMock.mock.calls[1][1].headers['If-Match']).toBe('12');
  });
  it('sends null when the editor clears an optional field', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json([{ id: 'e', updatedAt: 12 }]))
      .mockResolvedValueOnce(Response.json({ id: 'e', updatedAt: 13 }));
    vi.stubGlobal('fetch', fetchMock);
    const repos = createHttpRepositories();
    await repos.expenses.getAll();
    await repos.expenses.update('e', { notes: undefined, qty: undefined });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ notes: null, qty: null });
  });
  it('routes full JSON restore to the cloud snapshot endpoint preserving IDs', async () => {
    const backup = defaultBackup();
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true }));
    vi.stubGlobal('fetch', fetchMock);
    await importBackupFromJson(JSON.stringify(backup), createHttpRepositories());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/v1/snapshot');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body).categories).toEqual(backup.categories);
  });
  it('rejects unrelated JSON files and future backup versions before sending any write', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const repos = createHttpRepositories();
    expect((await importBackupFromJson('{}', repos)).errors.length).toBeGreaterThan(0);
    expect(
      (await importBackupFromJson(JSON.stringify({ ...defaultBackup(), version: 999 }), repos))
        .errors.length,
    ).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('clears expired sessions, sends bearer authentication, and disables HTTP caching', async () => {
    sessionStorage.setItem('expense-tracker-session', 'a'.repeat(43));
    const expired = vi.fn();
    window.addEventListener('expense-session-expired', expired);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ error: 'Expired' }, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiRequest('expenses')).rejects.toThrow('Expired');
    expect(sessionToken()).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      cache: 'no-store',
      credentials: 'omit',
      headers: { Authorization: `Bearer ${'a'.repeat(43)}` },
    });
    window.removeEventListener('expense-session-expired', expired);
    forgetSession();
  });
});
