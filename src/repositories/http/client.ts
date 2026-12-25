export const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
const SESSION_KEY = 'expense-tracker-session';

export function sessionToken(): string | null {
  return sessionStorage.getItem(SESSION_KEY);
}

export function acceptSignIn(): void {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('session');
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    sessionStorage.setItem(SESSION_KEY, token);
    // Remove the token before rendering the router or fetching any data.
    history.replaceState(null, '', `${location.pathname}${location.search}#/`);
  }
}

export function forgetSession() {
  sessionStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event('expense-session-expired'));
}

export async function apiRequest<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  version?: number,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/api/v1/${path}`, {
      method,
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(60_000),
      headers: {
        Authorization: `Bearer ${sessionToken() ?? ''}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(version === undefined ? {} : { 'If-Match': String(version) }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'Could not reach the database. Changes are not confirmed saved. Check your connection before retrying.',
    );
  }
  const data = await response.json();
  if (response.status === 401) forgetSession();
  if (!response.ok) throw new Error(data.error ?? 'The database request failed.');
  return data as T;
}
