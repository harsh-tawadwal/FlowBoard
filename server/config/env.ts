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

export const REFRESH_COOKIE_NAME = 'fb_refresh';
