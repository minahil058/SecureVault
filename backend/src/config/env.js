import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(backendRoot, '.env') });

const parsePositiveInt = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

/**
 * Resolves STORAGE_DIR to an absolute path. Absolute configured paths are kept,
 * while relative paths remain relative to the backend root for local development.
 *
 * Exported so deployment/storage tests can verify both behaviours without
 * starting the full server.
 */
export const resolveStorageDir = (configuredPath, baseDir = backendRoot) => {
  const target = configuredPath || './storage';
  return path.isAbsolute(target) ? path.resolve(target) : path.resolve(baseDir, target);
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const maxFileSizeMb = parsePositiveInt(process.env.MAX_FILE_SIZE_MB, 10);
const corsOrigin = (process.env.CORS_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');

export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 5000,
  corsOrigin,
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'sv_token',
  cookieSameSite: process.env.COOKIE_SAMESITE || (isProduction ? 'none' : 'lax'),
  csrfCookieName: process.env.CSRF_COOKIE_NAME || 'sv_csrf',
  csrfTokenTtlSeconds: parsePositiveInt(process.env.CSRF_TOKEN_TTL_SECONDS, 3600),
  fileEncryptionKey: process.env.FILE_ENCRYPTION_KEY || '',
  maxFileSizeBytes: Math.max(1, maxFileSizeMb) * 1024 * 1024,
  storageDir: resolveStorageDir(process.env.STORAGE_DIR),
};
