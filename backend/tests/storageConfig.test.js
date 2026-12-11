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

  it('creates the application subdirectory when the mount root already exists', async () => {
    // Simulate Render: the mount root (/var/data) already exists; we only create /var/data/storage.
    const mountRoot = path.join(tempRoot, 'mounted-disk');
    await fs.mkdir(mountRoot, { recursive: true });

    const appDir = path.join(mountRoot, 'storage');
    const first = await ensureStorageDirectory(appDir);
    const second = await ensureStorageDirectory(appDir);

    assert.equal(first, path.resolve(appDir));
    assert.equal(second, path.resolve(appDir));
    assert.equal((await fs.stat(appDir)).isDirectory(), true);
  });

  it('throws a clear error when the mount root does not exist', async () => {
    const nonexistentRoot = path.join(tempRoot, 'no-such-mount');
    const appDir = path.join(nonexistentRoot, 'storage');

    await assert.rejects(
      ensureStorageDirectory(appDir),
      (error) => {
        assert.ok(error.message.includes(nonexistentRoot));
        assert.ok(error.message.includes('Mount a persistent disk'));
        return true;
      }
    );
  });

  it('throws a clear EACCES error when the mount root is not writable', async () => {
    if (process.platform === 'win32') {
      // Windows does not enforce Unix permission bits; chmod 0o555 does not
      // prevent file creation. Skip the permission test on this platform.
      return;
    }

    const mountRoot = path.join(tempRoot, 'read-only-mount');
    await fs.mkdir(mountRoot, { recursive: true });
    await fs.chmod(mountRoot, 0o555); // read+execute only, no write

    const appDir = path.join(mountRoot, 'storage');

    await assert.rejects(
      ensureStorageDirectory(appDir),
      (error) => {
        assert.ok(error.message.includes(appDir));
        assert.ok(error.message.includes('Permission denied'));
        return true;
      }
    ).finally(() => {
      // Restore writability so cleanup can remove the directory
      fs.chmod(mountRoot, 0o755).catch(() => {});
    });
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
