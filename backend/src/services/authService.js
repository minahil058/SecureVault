import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { AppError } from '../utils/AppError.js';
import { signAuthToken } from '../utils/jwt.js';
import { validateLoginInput, validateRegisterInput } from '../utils/validators.js';

const BCRYPT_SALT_ROUNDS = 12;

const logAuthFailure = async (eventType, email, outcome, clientInfo) => {
  try {
    await AuditLog.create({
      eventType,
      userId: null,
      email,
      outcome,
      ipAddress: clientInfo?.ipAddress || null,
      userAgent: clientInfo?.userAgent || null,
      safeMetadata: { action: 'auth_failure', reason: eventType },
    });
  } catch (error) {
    console.error('[audit] Failed to write auth failure log:', error.message);
  }
};

export const registerUser = async (payload, clientInfo = null) => {
  const { name, email, password } = validateRegisterInput(payload);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    await logAuthFailure('REGISTRATION_DUPLICATE_EMAIL', email, 'failure', clientInfo);
    throw new AppError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name,
    email,
    passwordHash,
  });

  const publicUser = user.toPublicProfile();
  const token = signAuthToken(publicUser.id);

  return { user: publicUser, token };
};

export const loginUser = async (payload, clientInfo = null) => {
  const { email, password } = validateLoginInput(payload);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await logAuthFailure('LOGIN_USER_NOT_FOUND', email, 'failure', clientInfo);
    throw new AppError(401, 'Invalid email or password.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    await logAuthFailure('LOGIN_INVALID_PASSWORD', email, 'failure', clientInfo);
    throw new AppError(401, 'Invalid email or password.');
  }

  const publicUser = user.toPublicProfile();
  const token = signAuthToken(publicUser.id);

  return { user: publicUser, token };
};
