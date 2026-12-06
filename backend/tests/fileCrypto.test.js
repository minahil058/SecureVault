import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { decryptBuffer, encryptBuffer } from '../src/utils/fileCrypto.js';
import {
  buildContentDisposition,
  generateStoredFilename,
  resolveSafeStoragePath,
  sanitizeOriginalFilename,
} from '../src/utils/filePath.js';

describe('AES-256-GCM File Encryption & Path Safety', () => {
  let previousKey;

  beforeEach(() => {
    previousKey = process.env.FILE_ENCRYPTION_KEY;
    process.env.FILE_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
  });

  afterEach(() => {
    if (previousKey === undefined) {
      delete process.env.FILE_ENCRYPTION_KEY;
    } else {
      process.env.FILE_ENCRYPTION_KEY = previousKey;
    }
  });

  it('encrypts and decrypts text and binary payloads accurately', () => {
    const original = Buffer.from('SecureVault confidential payload: \x00\x01\xfe\xff', 'binary');
    const { encryptedBuffer, iv, authTag } = encryptBuffer(original);

    assert.ok(Buffer.isBuffer(encryptedBuffer));
    assert.equal(encryptedBuffer.equals(original), false);
    assert.equal(Buffer.from(iv, 'hex').length, 12);
    assert.equal(Buffer.from(authTag, 'hex').length, 16);

    const decrypted = decryptBuffer(encryptedBuffer, iv, authTag);
    assert.equal(decrypted.equals(original), true);
  });

  it('generates a unique 12-byte IV for each encryption operation', () => {
    const payload = Buffer.from('Identical plaintext content');
    const first = encryptBuffer(payload);
    const second = encryptBuffer(payload);

    assert.notEqual(first.iv, second.iv);
    assert.equal(Buffer.from(first.iv, 'hex').length, 12);
    assert.equal(Buffer.from(second.iv, 'hex').length, 12);
    assert.equal(first.encryptedBuffer.equals(second.encryptedBuffer), false);
  });

  it('rejects tampered ciphertext', () => {
    const payload = Buffer.from('Top secret semester project specification');
    const { encryptedBuffer, iv, authTag } = encryptBuffer(payload);

    const tampered = Buffer.from(encryptedBuffer);
    tampered[0] = tampered[0] ^ 0xff;

    assert.throws(
      () => decryptBuffer(tampered, iv, authTag),
      /decryption or integrity verification failed/i
    );
  });

  it('rejects tampered authentication tag or IV', () => {
    const payload = Buffer.from('Integrity check test payload');
    const { encryptedBuffer, iv, authTag } = encryptBuffer(payload);

    const badTag = Buffer.from(authTag, 'hex');
    badTag[0] = badTag[0] ^ 0x01;

    assert.throws(
      () => decryptBuffer(encryptedBuffer, iv, badTag.toString('hex')),
      /decryption or integrity verification failed/i
    );

    const badIv = Buffer.from(iv, 'hex');
    badIv[0] = badIv[0] ^ 0x01;

    assert.throws(
      () => decryptBuffer(encryptedBuffer, badIv.toString('hex'), authTag),
      /decryption or integrity verification failed/i
    );
  });

  it('rejects missing or invalid FILE_ENCRYPTION_KEY', () => {
    process.env.FILE_ENCRYPTION_KEY = 'short-key';
    assert.throws(
      () => encryptBuffer(Buffer.from('data')),
      /FILE_ENCRYPTION_KEY is missing or invalid/i
    );
  });

  it('prevents path traversal and validates stored filenames', () => {
    const baseDir = path.resolve('./storage');
    const validName = generateStoredFilename();
    const resolved = resolveSafeStoragePath(validName, baseDir);
    assert.equal(resolved.startsWith(`${baseDir}${path.sep}`), true);

    for (const unsafe of ['../secret.enc', '..\\secret.enc', 'nested/file.enc', 'plain.txt']) {
      assert.throws(() => resolveSafeStoragePath(unsafe, baseDir), /Invalid stored filename/);
    }

    assert.equal(sanitizeOriginalFilename('../../etc/passwd'), 'passwd');
    assert.equal(sanitizeOriginalFilename('..\\..\\secret\\doc.pdf'), 'doc.pdf');
    assert.match(buildContentDisposition('report "final".pdf'), /^attachment; filename="/);
  });
});
