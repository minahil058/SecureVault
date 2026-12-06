import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

/**
 * Ensures the configured private storage directory exists.
 *
 * STORAGE_DIR may be relative (local development) or absolute (for example a
 * Render Persistent Disk mounted at /var/data). Callers should always resolve
 * storage paths through this module/config so upload, download and delete use
 * the same directory.
 */
export const ensureStorageDirectory = async (baseDir = env.storageDir) => {
  const resolvedBase = path.resolve(baseDir);
  await fs.mkdir(resolvedBase, { recursive: true });
  return resolvedBase;
};

export const getStorageDirectory = () => path.resolve(env.storageDir);
