import { env } from '../config/env.js';
import { loginUser, registerUser } from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getClearCsrfCookieOptions } from '../utils/csrf.js';
import { getAuthCookieOptions, getClearCookieOptions } from '../utils/jwt.js';

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser(req.body);

  res.cookie(env.cookieName, token, getAuthCookieOptions());

  return sendSuccess(res, 201, 'Account registered successfully.', { user });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser(req.body);

  res.cookie(env.cookieName, token, getAuthCookieOptions());

  return sendSuccess(res, 200, 'Signed in successfully.', { user });
});

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(env.cookieName, getClearCookieOptions());
  res.clearCookie(env.csrfCookieName, getClearCsrfCookieOptions());

  return sendSuccess(res, 200, 'Signed out successfully.');
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, 'Authenticated user retrieved.', { user: req.user });
});
