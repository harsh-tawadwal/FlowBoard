const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function attemptRefresh(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'FlowBoard',
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          accessToken = null;
          return null;
        }
        const json = await res.json();
        const nextToken = json?.data?.accessToken ?? null;
        accessToken = nextToken;
        return nextToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const headers = new Headers(options.headers);
  const isCookieAuthRoute =
    path.includes('/auth/refresh') || path.includes('/auth/logout');
  if (isCookieAuthRoute && !headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'FlowBoard');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && retryOn401 && !path.includes('/auth/login') && !path.includes('/auth/register') && !path.includes('/auth/refresh')) {
    const newToken = await attemptRefresh();
    if (newToken) {
      return apiRequest<T>(path, options, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.error?.code || 'REQUEST_FAILED',
      json?.error?.message || `Request failed (${res.status})`,
      json?.error?.details
    );
  }

  return json?.data as T;
}

export function getApiBase(): string {
  return API_BASE;
}
