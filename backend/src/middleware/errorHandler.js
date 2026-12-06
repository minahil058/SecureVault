import { env } from '../config/env.js';

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate record conflict.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource identifier.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const firstIssue = Object.values(err.errors || {})[0];
    message = firstIssue?.message || 'Validation failed.';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Session is invalid or has expired. Please sign in again.';
  }

  // Do not expose unexpected internal error details (filesystem paths, driver errors,
  // etc.) to production clients. Known AppError messages remain user-facing.
  if (statusCode >= 500 && env.isProduction && err.name !== 'AppError') {
    console.error('[error] Unhandled server error:', err);
    message = 'Internal server error.';
  }

  const response = {
    success: false,
    message,
  };

  // Stable machine-readable code for client behaviour (e.g. one-time CSRF retry).
  if (typeof err.code === 'string' && err.code) {
    response.code = err.code;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};
