import { AppError } from './AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateRegisterInput = ({ name, email, password } = {}) => {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    throw new AppError(400, 'Full name must be between 2 and 80 characters.');
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError(400, 'Please provide a valid email address.');
  }

  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new AppError(400, 'Password must be between 8 and 128 characters.');
  }

  if (!password.trim()) {
    throw new AppError(400, 'Password cannot consist solely of whitespace.');
  }

  return {
    name: name.trim(),
    email: normalizedEmail,
    password,
  };
};

export const validateLoginInput = ({ email, password } = {}) => {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError(400, 'Please provide a valid email address.');
  }

  if (typeof password !== 'string' || password.length === 0) {
    throw new AppError(400, 'Password is required.');
  }

  if (password.length > 128) {
    throw new AppError(400, 'Password must not exceed 128 characters.');
  }

  return {
    email: normalizedEmail,
    password,
  };
};
