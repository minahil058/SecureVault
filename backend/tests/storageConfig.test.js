import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

const previousStorageDir = process.env.STORAGE_DIR;
const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'securevault-storage-config-'));
const configuredStorage = path.join(tempRoot, 'vault-data');

// Set before importing env/storage modules so this test exercises an absolute
// persistent-disk-style path rather than the local ./storage default.
process.env.STORAGE_DIR = configuredStorage;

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

  it('uses the configured absolute STORAGE_DIR for the shared storage root', () => {
    assert.equal(env.storageDir, path.resolve(configuredStorage));
    assert.equal(path.isAbsolute(env.storageDir), true);
    assert.equal(getStorageDirectory(), path.resolve(configuredStorage));
  });

  it('resolves relative paths from the backend root and preserves absolute paths', () => {
    const backendRoot = path.join(tempRoot, 'backend');
    const relative = resolveStorageDir('./storage', backendRoot);
    const absolute = path.join(tempRoot, 'mounted-disk', 'storage');

    assert.equal(relative, path.resolve(backendRoot, 'storage'));
    assert.equal(resolveStorageDir(absolute, backendRoot), path.resolve(absolute));
    assert.equal(path.isAbsolute(relative), true);
    assert.equal(path.isAbsolute(resolveStorageDir(absolute, backendRoot)), true);
  });

  it('creates nested storage directories safely and idempotently', async () => {
    const nested = path.join(tempRoot, 'nested', 'storage', 'files');

    const first = await ensureStorageDirectory(nested);
    const second = await ensureStorageDirectory(nested);

    assert.equal(first, path.resolve(nested));
    assert.equal(second, path.resolve(nested));
    assert.equal((await fs.stat(nested)).isDirectory(), true);
  });

  it('resolves upload/download/delete filenames inside the configured directory', () => {
    const storedFilename = generateStoredFilename();
    const resolved = resolveSafeStoragePath(storedFilename);

    assert.equal(resolved, path.resolve(configuredStorage, storedFilename));
    assert.equal(
      resolved.startsWith(`${path.resolve(configuredStorage)}${path.sep}`),
      true
    );
    assert.throws(() => resolveSafeStoragePath('../escape.enc'), /Invalid stored filename/);
  });
});
