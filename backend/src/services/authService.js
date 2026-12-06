import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signAuthToken } from '../utils/jwt.js';
import { validateLoginInput, validateRegisterInput } from '../utils/validators.js';

const BCRYPT_SALT_ROUNDS = 12;

export const registerUser = async (payload) => {
  const { name, email, password } = validateRegisterInput(payload);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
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

export const loginUser = async (payload) => {
  const { email, password } = validateLoginInput(payload);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const publicUser = user.toPublicProfile();
  const token = signAuthToken(publicUser.id);

  return { user: publicUser, token };
};
