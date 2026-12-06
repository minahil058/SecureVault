import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  CSRF_HEADER_NAME,
  createCsrfBindingId,
  createCsrfToken,
  getCsrfCookieOptions,
  isValidCsrfBindingId,
} from '../utils/csrf.js';

export const issueCsrfToken = asyncHandler(async (req, res) => {
  let bindingId = req.cookies?.[env.csrfCookieName];

  if (!isValidCsrfBindingId(bindingId)) {
    bindingId = createCsrfBindingId();
    res.cookie(env.csrfCookieName, bindingId, getCsrfCookieOptions());
  }

  const { token, expiresAt } = createCsrfToken({
    bindingId,
    userId: req.user?.id || null,
  });

  return sendSuccess(res, 200, 'CSRF token issued.', {
    csrfToken: token,
    headerName: CSRF_HEADER_NAME,
    expiresAt,
  });
});
