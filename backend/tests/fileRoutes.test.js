import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import dotenv from 'dotenv';
import {
  createCookieJar,
  csrfRequest,
  safeRequest,
} from './helpers/csrfClient.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env') });

const hasMongoUri = Boolean(process.env.MONGO_URI);
const testOrigin = (process.env.CORS_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');

describe('File Encryption Storage & Ownership API', { skip: !hasMongoUri }, () => {
  let app;
  let mongoose;
  let User;
  let VaultFile;
  let resolveSafeStoragePath;
  let server;
  let baseUrl;

  let prevJwtSecret;
  let prevFileKey;
  let prevStorageDir;
  let testStorageDir;

  const testRunId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const ownerEmail = `sv.owner.${testRunId}@example.com`;
  const otherEmail = `sv.other.${testRunId}@example.com`;
  const password = 'StrongTestPassword123!';

  const ownerJar = createCookieJar();
  const otherJar = createCookieJar();
  const trackedFileIds = new Set();

  const uploadSampleFile = async (jar, filename, content, mimeType = 'text/plain') => {
    const form = new FormData();
    form.append('file', new Blob([content], { type: mimeType }), filename);

    const res = await csrfRequest(baseUrl, jar, '/files/upload', {
      origin: testOrigin,
      method: 'POST',
      body: form,
    });

    assert.equal(res.status, 201, `Expected 201 upload status, got ${res.status}: ${res.text}`);
    const fileId = res.json?.data?.file?.id;
    assert.ok(fileId, 'Uploaded response must include file id');
    trackedFileIds.add(fileId);
    return res.json.data.file;
  };

  const cleanupSingleFile = async (fileId) => {
    if (!fileId || !VaultFile) return;
    const doc = await VaultFile.findById(fileId);
    if (doc) {
      try {
        const targetPath = resolveSafeStoragePath(doc.storedFilename);
        await fs.unlink(targetPath);
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
      await VaultFile.deleteOne({ _id: doc._id });
    }
    trackedFileIds.delete(fileId);
  };

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    prevFileKey = process.env.FILE_ENCRYPTION_KEY;
    prevStorageDir = process.env.STORAGE_DIR;

    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
      process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    }
    if (
      !process.env.FILE_ENCRYPTION_KEY ||
      !/^[0-9a-fA-F]{64}$/.test(process.env.FILE_ENCRYPTION_KEY)
    ) {
      process.env.FILE_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    }

    testStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'securevault-files-'));
    process.env.STORAGE_DIR = testStorageDir;

    ({ default: app } = await import('../src/app.js'));
    ({ default: mongoose } = await import('mongoose'));
    const { connectDatabase } = await import('../src/config/database.js');
    ({ default: User } = await import('../src/models/User.js'));
    ({ default: VaultFile } = await import('../src/models/VaultFile.js'));
    ({ resolveSafeStoragePath } = await import('../src/utils/filePath.js'));

    await connectDatabase();

    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;

    const regOwner = await csrfRequest(baseUrl, ownerJar, '/auth/register', {
      origin: testOrigin,
      json: { name: 'File Owner', email: ownerEmail, password },
    });
    assert.equal(regOwner.status, 201, `Owner registration failed: ${regOwner.text}`);

    const regOther = await csrfRequest(baseUrl, otherJar, '/auth/register', {
      origin: testOrigin,
      json: { name: 'Other User', email: otherEmail, password },
    });
    assert.equal(regOther.status, 201, `Other user registration failed: ${regOther.text}`);
  });

  after(async () => {
    try {
      if (trackedFileIds.size > 0 && VaultFile) {
        const docs = await VaultFile.find({ _id: { $in: [...trackedFileIds] } });
        for (const doc of docs) {
          try {
            const targetPath = resolveSafeStoragePath(doc.storedFilename);
            await fs.unlink(targetPath);
          } catch (err) {
            if (err.code !== 'ENOENT') {
              console.error('Test file cleanup warning:', err.message);
            }
          }
        }
        await VaultFile.deleteMany({ _id: { $in: [...trackedFileIds] } });
        trackedFileIds.clear();
      }

      if (User) {
        await User.deleteMany({ email: { $in: [ownerEmail, otherEmail] } });
      }
    } finally {
      if (server) {
        server.closeAllConnections?.();
        await new Promise((resolve) => server.close(resolve));
      }
      if (mongoose?.connection && mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      if (testStorageDir) {
        await fs.rm(testStorageDir, { recursive: true, force: true });
      }

      if (prevJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = prevJwtSecret;
      }
      if (prevFileKey === undefined) {
        delete process.env.FILE_ENCRYPTION_KEY;
      } else {
        process.env.FILE_ENCRYPTION_KEY = prevFileKey;
      }
      if (prevStorageDir === undefined) {
        delete process.env.STORAGE_DIR;
      } else {
        process.env.STORAGE_DIR = prevStorageDir;
      }
    }
  });

  it('blocks unauthenticated access to all file endpoints', async () => {
    const anonymousJar = createCookieJar();

    const listRes = await safeRequest(baseUrl, anonymousJar, '/files');
    assert.equal(listRes.status, 401);

    const form = new FormData();
    form.append('file', new Blob(['blocked'], { type: 'text/plain' }), 'blocked.txt');
    const uploadRes = await csrfRequest(baseUrl, anonymousJar, '/files/upload', {
      origin: testOrigin,
      body: form,
    });
    assert.equal(uploadRes.status, 401);

    const downloadRes = await safeRequest(
      baseUrl,
      anonymousJar,
      '/files/000000000000000000000000/download'
    );
    assert.equal(downloadRes.status, 401);

    const deleteRes = await csrfRequest(
      baseUrl,
      anonymousJar,
      '/files/000000000000000000000000',
      { origin: testOrigin, method: 'DELETE' }
    );
    assert.equal(deleteRes.status, 401);
  });

  it('rejects missing or empty file uploads', async () => {
    const missingRes = await csrfRequest(baseUrl, ownerJar, '/files/upload', {
      origin: testOrigin,
    });
    assert.equal(missingRes.status, 400);

    const emptyForm = new FormData();
    emptyForm.append('file', new Blob([], { type: 'text/plain' }), 'empty.txt');
    const emptyRes = await csrfRequest(baseUrl, ownerJar, '/files/upload', {
      origin: testOrigin,
      body: emptyForm,
    });
    assert.equal(emptyRes.status, 400);
  });

  it('stores only encrypted ciphertext in the configured absolute storage directory', async () => {
    const plaintextText = 'Confidential SecureVault file payload for disk encryption verification.';
    const fileMeta = await uploadSampleFile(ownerJar, 'secret-notes.txt', plaintextText);

    try {
      assert.equal(fileMeta.originalFilename, 'secret-notes.txt');
      assert.equal(fileMeta.mimeType, 'text/plain');
      assert.equal(fileMeta.size, Buffer.byteLength(plaintextText));
      assert.equal(fileMeta.iv, undefined);
      assert.equal(fileMeta.authTag, undefined);
      assert.equal(fileMeta.storedFilename, undefined);

      const dbRecord = await VaultFile.findById(fileMeta.id);
      assert.ok(dbRecord);
      assert.equal(Buffer.from(dbRecord.iv, 'hex').length, 12);
      assert.equal(Buffer.from(dbRecord.authTag, 'hex').length, 16);

      const diskPath = resolveSafeStoragePath(dbRecord.storedFilename);
      assert.equal(
        path.resolve(diskPath).startsWith(`${path.resolve(testStorageDir)}${path.sep}`),
        true
      );

      const diskBytes = await fs.readFile(diskPath);
      assert.equal(diskBytes.toString('utf8').includes(plaintextText), false);
    } finally {
      await cleanupSingleFile(fileMeta.id);
    }
  });

  it('enforces file ownership on list, download, and delete across users', async () => {
    const plaintextText = 'Owner-only encrypted document content.';
    const fileMeta = await uploadSampleFile(ownerJar, 'owner-doc.txt', plaintextText);

    try {
      const ownerList = await safeRequest(baseUrl, ownerJar, '/files');
      assert.equal(ownerList.status, 200);
      assert.equal(ownerList.json.data.files.some((f) => f.id === fileMeta.id), true);

      const otherList = await safeRequest(baseUrl, otherJar, '/files');
      assert.equal(otherList.status, 200);
      assert.equal(otherList.json.data.files.some((f) => f.id === fileMeta.id), false);

      const otherDownload = await safeRequest(
        baseUrl,
        otherJar,
        `/files/${fileMeta.id}/download`
      );
      assert.equal(otherDownload.status, 403);

      const otherDelete = await csrfRequest(baseUrl, otherJar, `/files/${fileMeta.id}`, {
        origin: testOrigin,
        method: 'DELETE',
      });
      assert.equal(otherDelete.status, 403);

      const ownerDownload = await safeRequest(
        baseUrl,
        ownerJar,
        `/files/${fileMeta.id}/download`
      );
      assert.equal(ownerDownload.status, 200);
      assert.equal(ownerDownload.text, plaintextText);
    } finally {
      await cleanupSingleFile(fileMeta.id);
    }
  });

  it('decrypts uploaded binary content accurately with secure download headers', async () => {
    const binaryPayload = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]);
    const fileMeta = await uploadSampleFile(
      ownerJar,
      '../../diagram.png',
      binaryPayload,
      'image/png'
    );

    try {
      assert.equal(fileMeta.originalFilename, 'diagram.png');

      const downloadRes = await safeRequest(
        baseUrl,
        ownerJar,
        `/files/${fileMeta.id}/download`
      );
      assert.equal(downloadRes.status, 200);
      assert.equal(downloadRes.buffer.equals(binaryPayload), true);
      assert.equal(downloadRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(downloadRes.headers.get('cache-control'), 'no-store');
      assert.match(downloadRes.headers.get('content-disposition') || '', /diagram\.png/);
    } finally {
      await cleanupSingleFile(fileMeta.id);
    }
  });

  it('rejects tampered ciphertext on disk during download', async () => {
    const fileMeta = await uploadSampleFile(ownerJar, 'tamper-check.txt', 'Integrity sensitive text');

    try {
      const dbRecord = await VaultFile.findById(fileMeta.id);
      const diskPath = resolveSafeStoragePath(dbRecord.storedFilename);
      const diskBytes = await fs.readFile(diskPath);

      const tamperedDiskBytes = Buffer.from(diskBytes);
      tamperedDiskBytes[0] = tamperedDiskBytes[0] ^ 0xff;
      await fs.writeFile(diskPath, tamperedDiskBytes);

      const tamperedRes = await safeRequest(
        baseUrl,
        ownerJar,
        `/files/${fileMeta.id}/download`
      );
      assert.equal(tamperedRes.status, 500);
      assert.match(tamperedRes.json?.message || '', /decryption or integrity verification failed/i);
    } finally {
      await cleanupSingleFile(fileMeta.id);
    }
  });

  it('returns 400 for invalid IDs and 404 for missing files', async () => {
    const invalidDownload = await safeRequest(baseUrl, ownerJar, '/files/not-valid-id/download');
    assert.equal(invalidDownload.status, 400);

    const invalidDelete = await csrfRequest(baseUrl, ownerJar, '/files/not-valid-id', {
      origin: testOrigin,
      method: 'DELETE',
    });
    assert.equal(invalidDelete.status, 400);

    const missingDownload = await safeRequest(
      baseUrl,
      ownerJar,
      '/files/000000000000000000000000/download'
    );
    assert.equal(missingDownload.status, 404);

    const missingDelete = await csrfRequest(
      baseUrl,
      ownerJar,
      '/files/000000000000000000000000',
      { origin: testOrigin, method: 'DELETE' }
    );
    assert.equal(missingDelete.status, 404);
  });

  it('deletes encrypted file from both disk and MongoDB', async () => {
    const fileMeta = await uploadSampleFile(ownerJar, 'to-delete.txt', 'Delete me cleanly');
    const dbRecord = await VaultFile.findById(fileMeta.id);
    const diskPath = resolveSafeStoragePath(dbRecord.storedFilename);

    const deleteRes = await csrfRequest(baseUrl, ownerJar, `/files/${fileMeta.id}`, {
      origin: testOrigin,
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    trackedFileIds.delete(fileMeta.id);

    await assert.rejects(() => fs.access(diskPath));
    assert.equal(await VaultFile.findById(fileMeta.id), null);

    const downloadAfterDelete = await safeRequest(
      baseUrl,
      ownerJar,
      `/files/${fileMeta.id}/download`
    );
    assert.equal(downloadAfterDelete.status, 404);
  });
});
