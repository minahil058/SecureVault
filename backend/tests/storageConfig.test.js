import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

const previousStorageDir = process.env.STORAGE_DIR;
const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'securevault-storage-config-'));
const backendRoot = path.join(tempRoot, 'backend');

// Set before importing env/storage modules so this test uses a backend-relative path.
process.env.STORAGE_DIR = './storage';
process.env.STORAGE_DIR = path.join(backendRoot, 'storage');

// After the imports below, STORAGE_DIR will be resolved to the backend-relative path.

const { env, resolveStorageDir } = await import('../src/config/env.js');
const { ensureStorageDirectory, getStorageDirectory } = await import('../src/utils/storage.js');
const { generateStoredFilename, resolveSafeStoragePath } = await import('../src/utils/filePath.js');

describe('Persistent file storage configuration', () => {
  after(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });

    if (previousStorageDir === undefined) {
      delete process.env.STORAGE_DIR;
    } else {
      process.env.STORAGE_DIR = previousStorageDir;
    }
  });

  it('uses the configured STORAGE_DIR resolved from the backend project root', () => {
    assert.equal(env.storageDir, path.resolve(backendRoot, 'storage'));
    assert.equal(path.isAbsolute(env.storageDir), false);
    assert.equal(getStorageDirectory(), path.resolve(backendRoot, 'storage'));
  });

  it('resolves relative STORAGE_DIR from the backend project root', () => {
    // Relatively from the project root: ./storage → backend/storage
    const resolved = resolveStorageDir('./storage');
    assert.equal(resolved, path.resolve(backendRoot, 'storage'));
    assert.equal(path.isAbsolute(resolved), true);
  });

  it('creates the backend/storage directory recursively if it does not exist', async () => {
    const storageDir = path.join(backendRoot, 'storage', 'nested', 'dir');

    const first = await ensureStorageDirectory(storageDir);
    const second = await ensureStorageDirectory(storageDir);

    assert.equal(first, path.resolve(storageDir));
    assert.equal(second, path.resolve(storageDir));
    assert.equal((await fs.stat(storageDir)).isDirectory(), true);
  });

  it('resolves upload/download/delete filenames inside the configured directory', () => {
    const storedFilename = generateStoredFilename();
    const resolved = resolveSafeStoragePath(storedFilename);

    assert.equal(resolved, path.resolve(backendRoot, 'storage', storedFilename));
    assert.equal(
      resolved.startsWith(`${path.resolve(backendRoot, 'storage')}${path.sep}`),
      true
    );
    assert.throws(() => resolveSafeStoragePath('../escape.enc'), /Invalid stored filename/);
  });
});
