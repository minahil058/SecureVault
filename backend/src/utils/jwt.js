import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const DEFAULT_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const parseDurationMs = (expiresIn) => {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn)) {
    return expiresIn * 1000;
  }
  if (typeof expiresIn !== 'string') return DEFAULT_COOKIE_MAX_AGE_MS;

  const match = /^(\d+)([smhd])$/i.exec(expiresIn.trim());
  if (!match) return DEFAULT_COOKIE_MAX_AGE_MS;

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * multipliers[unit];
};

const assertJwtSecret = () => {
  if (!env.jwtSecret || env.jwtSecret.trim().length < 16) {
    throw new AppError(
      500,
      'JWT_SECRET is not properly configured on the server. Set a strong secret in environment variables.'
    );
  }
};

export const signAuthToken = (userId) => {
  assertJwtSecret();
  return jwt.sign({ sub: userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

export const verifyAuthToken = (token) => {
  assertJwtSecret();
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
};

export const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.cookieSameSite,
  path: '/',
  maxAge: parseDurationMs(env.jwtExpiresIn),
});

export const getClearCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.cookieSameSite,
  path: '/',
});
