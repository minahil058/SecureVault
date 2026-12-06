import axios from 'axios';
import { env } from '../config/env';
import {
  CSRF_HEADER_NAME,
  clearCsrfToken,
  ensureCsrfToken,
  isUnsafeMethod,
  refreshCsrfToken,
} from './csrfService';

let onUnauthorizedCallback = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
};

const setHeader = (headers, name, value) => {
  if (!headers) return;

  if (typeof headers.set === 'function') {
    headers.set(name, value);
  } else {
    headers[name] = value;
  }
};

const RETRYABLE_CSRF_CODES = new Set([
  'CSRF_TOKEN_MISSING',
  'CSRF_TOKEN_INVALID',
  'CSRF_TOKEN_EXPIRED',
]);

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  if (!isUnsafeMethod(config.method)) {
    return config;
  }

  const existingToken =
    config.headers?.get?.(CSRF_HEADER_NAME) ?? config.headers?.[CSRF_HEADER_NAME];

  if (!existingToken) {
    const token = await ensureCsrfToken();
    config.headers = config.headers || {};
    setHeader(config.headers, CSRF_HEADER_NAME, token);
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const errorCode = error.response?.data?.code;
    const requestUrl = error.config?.url || '';
    const originalRequest = error.config;
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/me');
    const isCsrfError =
      status === 403 && RETRYABLE_CSRF_CODES.has(errorCode);

    if (status === 401 && !isAuthEndpoint && onUnauthorizedCallback) {
      clearCsrfToken();
      onUnauthorizedCallback();
    }

    // A CSRF rejection occurs before the route handler, so retrying once after
    // refreshing the token (and its browser binding cookie) is safe. The flag
    // prevents an infinite loop if the refreshed token is also rejected.
    if (
      isCsrfError &&
      originalRequest &&
      !originalRequest._csrfRetry &&
      !requestUrl.includes('/csrf/token')
    ) {
      originalRequest._csrfRetry = true;

      return refreshCsrfToken()
        .then((token) => {
          originalRequest.headers = originalRequest.headers || {};
          setHeader(originalRequest.headers, CSRF_HEADER_NAME, token);
          return apiClient(originalRequest);
        })
        .catch(() => Promise.reject(error));
    }

    return Promise.reject(error);
  }
);

export const extractApiErrorMessage = async (
  error,
  fallbackMessage = 'An unexpected error occurred.'
) => {
  if (error?.response?.status === 401) {
    return 'Your session has expired or is unauthorized. Please sign in again.';
  }

  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) {
        return parsed.message;
      }
    } catch {
      // Ignore non-JSON blob error body
    }
  }

  if (data?.message) {
    return data.message;
  }

  if (error?.message) {
    return error.message;
  }

  return fallbackMessage;
};

export default apiClient;
