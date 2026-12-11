import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Ensures the configured private storage directory exists.
 *
 * STORAGE_DIR may be relative (local development) or absolute. Relative paths
 * are resolved from the backend project root (one directory above src/). Absolute
 * paths are used as-is. This module is called at server start to guarantee the
 * directory exists before any file operations.
 *
 * Local development default: ./storage (relative to the backend project root).
 * In production, set STORAGE_DIR to an absolute path on persistent disk or a
 * relative path that resolves correctly in your deployment environment.
 */
export const ensureStorageDirectory = async (baseDir = env.storageDir) => {
  // Resolve relative paths from the backend project root (parent of src/).
  // __dirname is .../backend/src; the project root is one level up.
  const projectRoot = path.resolve(path.join(__dirname, '..', '..'));
  const target = path.isAbsolute(baseDir) ? baseDir : path.resolve(projectRoot, baseDir);

  try {
    await fs.mkdir(target, { recursive: true });
    return target;
  } catch (error) {
    // Re-throw with context; do not silently fall back to ephemeral storage.
    throw new Error(
      `Failed to create storage directory: ${target}. ${error.message}`
    );
  }
};

export const getStorageDirectory = () => path.resolve(env.storageDir);
