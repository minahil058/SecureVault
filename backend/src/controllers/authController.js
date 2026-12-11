import { env } from '../config/env.js';
import { loginUser, registerUser } from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getClearCsrfCookieOptions } from '../utils/csrf.js';
import { getAuthCookieOptions, getClearCookieOptions } from '../utils/jwt.js';
import { logAuditEvent } from '../services/auditLogService.js';

const getClientInfo = (req) => ({
  ipAddress: req.ip || req.connection?.remoteAddress || null,
  userAgent: req.get('User-Agent') || null,
});

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser(req.body, getClientInfo(req));

  res.cookie(env.cookieName, token, getAuthCookieOptions());

  await logAuditEvent({
    eventType: 'USER_REGISTRATION',
    userId: user.id,
    email: user.email,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: { action: 'account_created' },
  });

  return sendSuccess(res, 201, 'Account registered successfully.', { user });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body, getClientInfo(req));

  res.cookie(env.cookieName, token, getAuthCookieOptions());

  await logAuditEvent({
    eventType: 'USER_LOGIN',
    userId: user.id,
    email: user.email,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: { action: 'user_authenticated' },
  });

  return sendSuccess(res, 200, 'Signed in successfully.', { user });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie(env.cookieName, getClearCookieOptions());
  res.clearCookie(env.csrfCookieName, getClearCsrfCookieOptions());

  await logAuditEvent({
    eventType: 'USER_LOGOUT',
    userId: req.user?.id || null,
    email: req.user?.email || null,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: { action: 'session_terminated' },
  });

  return sendSuccess(res, 200, 'Signed out successfully.');
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, 'Authenticated user retrieved.', { user: req.user });
});
