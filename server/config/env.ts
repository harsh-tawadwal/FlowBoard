import crypto from 'node:crypto';

const ephemeralSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 3000,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || '',
  APP_URL: process.env.APP_URL || '',
  JWT_SECRET: process.env.JWT_SECRET || ephemeralSecret,
  ACCESS_TOKEN_TTL_SECONDS: 60 * 60, // 1 hour
  REFRESH_TOKEN_TTL_DAYS: 7,
  IS_PRODUCTION: process.env.NODE_ENV === 'production',
};

export function normalizeOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      (url.pathname !== '/' && url.pathname !== '') ||
      url.search ||
      url.hash
    ) {
      return '';
    }
    return url.origin;
  } catch {
    return '';
  }
}

export function getAllowedOrigins(): string[] {
  return env.CLIENT_ORIGIN.split(',').map((origin) => normalizeOrigin(origin.trim())).filter(Boolean);
}

export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin || !env.IS_PRODUCTION) {
    return true;
  }
  const normalized = normalizeOrigin(origin);
  return Boolean(normalized) && getAllowedOrigins().includes(normalized);
}

export const REFRESH_COOKIE_NAME = 'fb_refresh';
