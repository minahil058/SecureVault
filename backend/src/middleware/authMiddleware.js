import { env } from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAuthToken } from '../utils/jwt.js';

/**
 * Attaches req.user when a valid session cookie exists, but never rejects.
 * Used by the public CSRF token endpoint to user-bind the token when possible.
 */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[env.cookieName];

  if (!token) {
    return next();
  }

  try {
    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub);

    if (user) {
      req.user = user.toPublicProfile();
    }
  } catch {
    // A stale or invalid session is simply treated as anonymous here.
  }

  return next();
});

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[env.cookieName];

  if (!token) {
    throw new AppError(401, 'Authentication required. Please sign in.');
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, 'Session is invalid or has expired. Please sign in again.');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new AppError(401, 'Account associated with this session no longer exists.');
  }

  req.user = user.toPublicProfile();

  // Unsafe requests reached this point only after the global CSRF guard. Require
  // the signed token to be bound to this exact user, not merely to a browser.
  if (req.csrf && req.csrf.sub !== req.user.id) {
    throw new AppError(
      403,
      'CSRF token is not bound to the authenticated session. Request a new token and retry.',
      'CSRF_TOKEN_INVALID'
    );
  }

  next();
});
