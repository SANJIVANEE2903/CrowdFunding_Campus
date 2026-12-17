import { auth } from '../lib/firebase.ts';

// Custom email/password session token kept strictly in JS memory (never localStorage)
let memorySessionToken: string | null = null;

export function setMemorySessionToken(token: string | null): void {
  memorySessionToken = token;
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}

export async function getActiveBearerToken(): Promise<string | null> {
  if (memorySessionToken) return memorySessionToken;
  await auth.authStateReady();
  const fbUser = auth.currentUser;
  if (fbUser) {
    return fbUser.getIdToken();
  }
  return null;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = await getActiveBearerToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else if (options.requireAuth) {
    throw new Error('Please sign in to continue.');
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!response.ok) throw new Error('Export failed.');
    return (await response.text()) as unknown as T;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${response.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}
