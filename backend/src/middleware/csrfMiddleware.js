import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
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

const assertAllowedOrigin = (req) => {
  const origin = req.get('origin');

  // Cross-site browsers send Origin on unsafe requests. Requiring an exact match
  // (never "*") prevents a different site from driving authenticated requests.
  if (!origin || origin !== env.corsOrigin) {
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
export const csrfProtection = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  try {
    assertAllowedOrigin(req);

    const bindingId = req.cookies?.[env.csrfCookieName];
    if (!isValidCsrfBindingId(bindingId)) {
      throw new AppError(
        403,
        'CSRF browser binding is missing. Request a new CSRF token and retry.',
        'CSRF_TOKEN_MISSING'
      );
    }

    const token = req.get(CSRF_HEADER_NAME);
    if (!token) {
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
