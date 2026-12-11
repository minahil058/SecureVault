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
 *
 * The parent directory of STORAGE_DIR (for example /var/data on Render) is
 * expected to already exist as the Persistent Disk mount point. This function
 * never attempts to create the mount root itself — it only creates the
 * application subdirectory (for example /var/data/storage).
 */
export const ensureStorageDirectory = async (baseDir = env.storageDir) => {
  const resolvedBase = path.resolve(baseDir);
  const parentDir = path.dirname(resolvedBase);

  // Verify the mount root exists (e.g. /var/data). Do NOT create it — it must
  // be provided by the hosting platform (Render Persistent Disk).
  let parentExists = true;
  try {
    await fs.access(parentDir, fs.constants.F_OK);
  } catch {
    parentExists = false;
  }

  if (!parentExists) {
    throw new Error(
      `Storage mount root does not exist: ${parentDir}. ` +
        `Mount a persistent disk at ${parentDir} before starting, or set STORAGE_DIR ` +
        `to an existing writable directory. Current STORAGE_DIR: ${baseDir}`
    );
  }

  // Create only the application subdirectory. recursive: false ensures we never
  // accidentally create the mount root or any intermediate parent directories.
  try {
    await fs.mkdir(resolvedBase, { recursive: false });
  } catch (error) {
    if (error.code === 'EEXIST') {
      // Directory already exists — that is acceptable (idempotent startup).
      return resolvedBase;
    }
    if (error.code === 'EACCES' || error.code === 'EPERM') {
      throw new Error(
        `Permission denied creating storage directory: ${resolvedBase}. ` +
          `Ensure the persistent disk at ${parentDir} is writable by this process. ` +
          `Current STORAGE_DIR: ${baseDir}`
      );
    }
    throw error;
  }

  return resolvedBase;
};

export const getStorageDirectory = () => path.resolve(env.storageDir);
