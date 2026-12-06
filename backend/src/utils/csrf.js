import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

export const CSRF_HEADER_NAME = 'X-CSRF-Token';

const CSRF_TOKEN_VERSION = 'v1';
const BINDING_ID_REGEX = /^[0-9a-f]{64}$/;
const MAX_TOKEN_LENGTH = 4096;
const MAX_TOKEN_TTL_SECONDS = 24 * 60 * 60;
const CLOCK_SKEW_SECONDS = 30;

const csrfError = (message, code) => new AppError(403, message, code);

const getSigningKey = () => {
  const secret = (process.env.JWT_SECRET ?? env.jwtSecret ?? '').trim();

  if (secret.length < 16) {
    throw new AppError(
      500,
      'JWT_SECRET is not properly configured on the server. Set a strong secret in environment variables.',
      'SERVER_CONFIG_ERROR'
    );
  }

  // Derive a dedicated CSRF key so the raw JWT signing secret is never used directly.
  return crypto.createHmac('sha256', secret).update('SecureVault.csrf.token.v1').digest();
};

const signEncodedPayload = (encodedPayload) =>
  crypto.createHmac('sha256', getSigningKey()).update(encodedPayload).digest('base64url');

export const createCsrfBindingId = () => crypto.randomBytes(32).toString('hex');

export const isValidCsrfBindingId = (value) =>
  typeof value === 'string' && BINDING_ID_REGEX.test(value);

/**
 * Creates a signed, expiring CSRF token bound to a browser-specific binding
 * cookie and, when available, the authenticated user ID.
 */
export const createCsrfToken = ({
  bindingId,
  userId = null,
  ttlSeconds = env.csrfTokenTtlSeconds,
  now = Date.now(),
} = {}) => {
  if (!isValidCsrfBindingId(bindingId)) {
    throw new AppError(500, 'A valid CSRF binding identifier is required.');
  }

  const safeTtl = Number.isFinite(ttlSeconds)
    ? Math.min(Math.trunc(ttlSeconds), MAX_TOKEN_TTL_SECONDS)
    : env.csrfTokenTtlSeconds;
  const issuedAt = Math.floor(now / 1000);
  const payload = {
    v: CSRF_TOKEN_VERSION,
    sid: bindingId,
    sub: userId || null,
    iat: issuedAt,
    exp: issuedAt + safeTtl,
    jti: crypto.randomBytes(16).toString('hex'),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signEncodedPayload(encodedPayload);

  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    payload,
  };
};

/**
 * Verifies signature, expiry, binding-cookie match and optional user match.
 * Throws a 403 AppError with a stable code on failure.
 */
export const verifyCsrfToken = (token, { bindingId, userId } = {}) => {
  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) {
    throw csrfError('CSRF token is missing or malformed.', 'CSRF_TOKEN_INVALID');
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw csrfError('CSRF token is missing or malformed.', 'CSRF_TOKEN_INVALID');
  }

  const [encodedPayload, providedSignature] = parts;
  let expectedSignature;
  try {
    expectedSignature = signEncodedPayload(encodedPayload);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw csrfError('CSRF token could not be verified.', 'CSRF_TOKEN_INVALID');
  }

  const provided = Buffer.from(providedSignature, 'base64url');
  const expected = Buffer.from(expectedSignature, 'base64url');

  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    throw csrfError('CSRF token signature is invalid.', 'CSRF_TOKEN_INVALID');
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    throw csrfError('CSRF token is missing or malformed.', 'CSRF_TOKEN_INVALID');
  }

  if (
    !payload ||
    payload.v !== CSRF_TOKEN_VERSION ||
    !isValidCsrfBindingId(payload.sid) ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number' ||
    typeof payload.jti !== 'string'
  ) {
    throw csrfError('CSRF token is missing or malformed.', 'CSRF_TOKEN_INVALID');
  }

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp <= now) {
    throw csrfError('CSRF token has expired. Request a new token and retry.', 'CSRF_TOKEN_EXPIRED');
  }

  if (payload.iat > now + CLOCK_SKEW_SECONDS || payload.exp - payload.iat > MAX_TOKEN_TTL_SECONDS) {
    throw csrfError('CSRF token lifetime is invalid.', 'CSRF_TOKEN_INVALID');
  }

  if (bindingId !== undefined && payload.sid !== bindingId) {
    throw csrfError('CSRF token is not bound to this browser session.', 'CSRF_TOKEN_INVALID');
  }

  if (userId !== undefined && payload.sub !== userId) {
    throw csrfError('CSRF token is not bound to the authenticated session.', 'CSRF_TOKEN_INVALID');
  }

  return payload;
};

export const getCsrfCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.cookieSameSite,
  path: '/',
  maxAge: Math.min(env.csrfTokenTtlSeconds, MAX_TOKEN_TTL_SECONDS) * 1000,
});

export const getClearCsrfCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.cookieSameSite,
  path: '/',
});
