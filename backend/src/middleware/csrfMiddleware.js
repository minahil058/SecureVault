import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import AuditLog from '../models/AuditLog.js';
import {
  CSRF_HEADER_NAME,
  isValidCsrfBindingId,
  verifyCsrfToken,
} from '../utils/csrf.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const originError = () =>
  new AppError(
    403,
    'Request origin is missing or is not the configured frontend origin.',
    'CSRF_ORIGIN_INVALID'
  );

const logCsrfRejection = async (req, reason) => {
  try {
    await AuditLog.create({
      eventType: 'CSRF_REJECTION',
      userId: req.user?.id || null,
      email: req.user?.email || null,
      outcome: 'failure',
      ipAddress: req.ip || req.connection?.remoteAddress || null,
      userAgent: req.get('User-Agent') || null,
      safeMetadata: {
        action: 'csrf_rejection',
        reason,
        method: req.method,
        path: req.path,
      },
    });
  } catch (error) {
    console.error('[audit] Failed to write CSRF rejection log:', error.message);
  }
};

const assertAllowedOrigin = async (req) => {
  const origin = req.get('origin');

  // Cross-site browsers send Origin on unsafe requests. Requiring an exact match
  // (never "*") prevents a different site from driving authenticated requests.
  if (!origin || origin !== env.corsOrigin) {
    await logCsrfRejection(req, 'CSRF_ORIGIN_INVALID');
    throw originError();
  }
};

/**
 * Global CSRF guard for unsafe /api requests.
 *
 * The signed token must:
 *  - be present in the X-CSRF-Token header,
 *  - match the HttpOnly browser-binding cookie,
 *  - be unexpired and untampered.
 *
 * Authenticated routes additionally verify token-to-user binding in requireAuth.
 * Safe GET/HEAD/OPTIONS requests are never blocked.
 */
export const csrfProtection = async (req, _res, next) => {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  try {
    await assertAllowedOrigin(req);

    const bindingId = req.cookies?.[env.csrfCookieName];
    if (!isValidCsrfBindingId(bindingId)) {
      await logCsrfRejection(req, 'CSRF_TOKEN_MISSING');
      throw new AppError(
        403,
        'CSRF browser binding is missing. Request a new CSRF token and retry.',
        'CSRF_TOKEN_MISSING'
      );
    }

    const token = req.get(CSRF_HEADER_NAME);
    if (!token) {
      await logCsrfRejection(req, 'CSRF_TOKEN_MISSING');
      throw new AppError(
        403,
        `CSRF token is required in the ${CSRF_HEADER_NAME} header.`,
        'CSRF_TOKEN_MISSING'
      );
    }

    req.csrf = verifyCsrfToken(token, { bindingId });
    return next();
  } catch (error) {
    return next(error);
  }
};
