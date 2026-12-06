import axios from 'axios';
import { env } from '../config/env';

export const CSRF_HEADER_NAME = 'X-CSRF-Token';

const SAFE_METHODS = new Set(['get', 'head', 'options']);
const EXPIRY_SKEW_MS = 30 * 1000;

let csrfToken = null;
let csrfExpiresAtMs = 0;
let inflightRequest = null;

// The CSRF endpoint is intentionally called through a separate client so the
// request interceptor in apiClient cannot recurse while obtaining a token.
const csrfClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

export const isUnsafeMethod = (method = 'get') =>
  !SAFE_METHODS.has(String(method || 'get').toLowerCase());

const requestToken = async () => {
  const response = await csrfClient.get('/csrf/token');
  const payload = response?.data?.data;

  if (!payload?.csrfToken) {
    throw new Error('CSRF token endpoint returned no token.');
  }

  csrfToken = payload.csrfToken;
  const parsedExpiry = payload.expiresAt ? Date.parse(payload.expiresAt) : NaN;
  csrfExpiresAtMs = Number.isFinite(parsedExpiry) ? parsedExpiry : Date.now() + 60 * 1000;

  return csrfToken;
};

export const ensureCsrfToken = async () => {
  if (csrfToken && Date.now() < csrfExpiresAtMs - EXPIRY_SKEW_MS) {
    return csrfToken;
  }

  if (!inflightRequest) {
    inflightRequest = requestToken().finally(() => {
      inflightRequest = null;
    });
  }

  return inflightRequest;
};

export const refreshCsrfToken = async () => {
  csrfToken = null;
  csrfExpiresAtMs = 0;
  inflightRequest = null;
  return ensureCsrfToken();
};

export const clearCsrfToken = () => {
  csrfToken = null;
  csrfExpiresAtMs = 0;
};
