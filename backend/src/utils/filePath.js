import crypto from 'node:crypto';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const STORED_FILENAME_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.enc$/i;

/**
 * Generates an unpredictable, path-safe storage filename unrelated to user input.
 */
export const generateStoredFilename = () => `${crypto.randomUUID()}.enc`;

/**
 * Sanitizes a user-supplied filename for safe metadata storage (never used for disk paths).
 */
export const sanitizeOriginalFilename = (rawName) => {
  if (typeof rawName !== 'string') {
    return 'unnamed-file';
  }

  // Normalize Windows/POSIX separators so path.basename strips any traversal segments
  const baseName = path.posix.basename(rawName.replace(/\\/g, '/'));
  // eslint-disable-next-line no-control-regex
  const cleaned = baseName.replace(/[\x00-\x1f\x7f]/g, '').trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'unnamed-file';
  }

  return cleaned.slice(0, 255);
};

/**
 * Resolves a stored filename inside the configured private storage directory
 * and blocks path traversal attempts.
 */
export const resolveSafeStoragePath = (storedFilename, baseDir = env.storageDir) => {
  if (
    typeof storedFilename !== 'string' ||
    path.basename(storedFilename) !== storedFilename ||
    !STORED_FILENAME_REGEX.test(storedFilename)
  ) {
    throw new AppError(400, 'Invalid stored filename reference.');
  }

  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, storedFilename);

  if (!resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new AppError(400, 'Invalid storage path.');
  }

  return resolvedTarget;
};

/**
 * Formats a safe Content-Disposition attachment header preventing header injection.
 */
export const buildContentDisposition = (filename) => {
  const safeName = sanitizeOriginalFilename(filename);
  const asciiFallback = safeName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\;]/g, '_');
  const encoded = encodeURIComponent(safeName);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
};
