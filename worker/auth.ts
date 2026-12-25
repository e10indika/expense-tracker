import type { Env } from './types';
import { HttpError } from './types';

const encoder = new TextEncoder();
export const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
export async function hash(value: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
}

function stateCookie(request: Request, value: string, maxAge: number) {
  return `oauth_state=${value}; HttpOnly; SameSite=Lax; Path=/auth/; Max-Age=${maxAge}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}

export async function authRoute(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const redirectUri = `${url.origin}/auth/callback`;
  if (url.pathname === '/auth/login' && request.method === 'GET') {
    const state = randomToken();
    const verifier = randomToken();
    const target = new URL('https://github.com/login/oauth/authorize');
    target.search = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: redirectUri,
      state,
      scope: '',
      code_challenge: await hash(verifier),
      code_challenge_method: 'S256',
    }).toString();
    return new Response(null, {
      status: 302,
      headers: {
        Location: target.href,
        'Set-Cookie': stateCookie(request, `${state}.${verifier}`, 600),
      },
    });
  }
  if (url.pathname !== '/auth/callback' || request.method !== 'GET') {
    throw new HttpError(404, 'Not found');
  }
  const stored = request.headers
    .get('Cookie')
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('oauth_state='))
    ?.slice('oauth_state='.length);
  const [state, verifier] = stored?.split('.') ?? [];
  const code = url.searchParams.get('code');
  if (!state || !verifier || state !== url.searchParams.get('state') || !code) {
    throw new HttpError(400, 'Sign-in expired or was cancelled. Return to the app and try again.');
  }
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  const token = (await tokenResponse.json()) as { access_token?: string };
  if (!tokenResponse.ok || !token.access_token) throw new HttpError(401, 'GitHub sign-in failed.');
  const profileResponse = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'User-Agent': 'expense-tracker',
      Accept: 'application/vnd.github+json',
    },
  });
  const profile = (await profileResponse.json()) as { id?: number };
  if (!profileResponse.ok || String(profile.id) !== env.ALLOWED_GITHUB_ID) {
    throw new HttpError(403, 'This tracker is restricted to its owner.');
  }
  // GitHub's token is never stored or sent to the frontend. Sessions are random,
  // revocable, and stored only as hashes in D1.
  const session = randomToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
    env.DB.prepare('INSERT INTO sessions(token_hash, expires_at) VALUES (?, ?)').bind(
      await hash(session),
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ),
  ]);
  const app = new URL(env.APP_URL);
  app.hash = new URLSearchParams({ session }).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: app.href,
      'Set-Cookie': stateCookie(request, '', 0),
    },
  });
}

export async function requireSession(request: Request, env: Env): Promise<string> {
  const authorization = request.headers.get('Authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(401, 'Please sign in.');
  const tokenHash = await hash(token);
  const session = await env.DB.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ expires_at: number }>();
  if (!session || session.expires_at <= Date.now())
    throw new HttpError(401, 'Your session expired. Please sign in again.');
  return tokenHash;
}
