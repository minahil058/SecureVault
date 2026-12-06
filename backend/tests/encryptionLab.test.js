import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import dotenv from 'dotenv';
import {
  decryptLabCiphertext,
  encryptLabPlaintext,
  MAX_LAB_PLAINTEXT_BYTES,
} from '../src/services/encryptionLabService.js';
import {
  createCookieJar,
  csrfRequest,
} from './helpers/csrfClient.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env') });

const testOrigin = (process.env.CORS_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');

describe('Encryption Lab Service (AES-256-GCM)', () => {
  let prevFileKey;

  beforeEach(() => {
    prevFileKey = process.env.FILE_ENCRYPTION_KEY;
    process.env.FILE_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
  });

  afterEach(() => {
    if (prevFileKey === undefined) {
      delete process.env.FILE_ENCRYPTION_KEY;
    } else {
      process.env.FILE_ENCRYPTION_KEY = prevFileKey;
    }
  });

  it('produces ciphertext differing from plaintext and decrypts accurately in hex and base64', () => {
    const plaintext = 'SecureVault Encryption Lab Demonstration Message 123!';

    for (const format of ['hex', 'base64']) {
      const encrypted = encryptLabPlaintext({ plaintext, outputFormat: format });
      assert.equal(encrypted.algorithm, 'AES-256-GCM');
      assert.equal(encrypted.format, format);
      assert.notEqual(encrypted.ciphertext, plaintext);
      assert.notEqual(encrypted.ciphertext, Buffer.from(plaintext, 'utf8').toString(format));
      assert.equal(Buffer.from(encrypted.iv, 'hex').length, 12);
      assert.equal(Buffer.from(encrypted.authTag, 'hex').length, 16);
      assert.equal(JSON.stringify(encrypted).includes(process.env.FILE_ENCRYPTION_KEY), false);

      const decrypted = decryptLabCiphertext({
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        inputFormat: format,
      });
      assert.equal(decrypted.plaintext, plaintext);
    }
  });

  it('generates a fresh 12-byte IV on every encryption call', () => {
    const plaintext = 'Same plaintext input';
    const first = encryptLabPlaintext({ plaintext, outputFormat: 'hex' });
    const second = encryptLabPlaintext({ plaintext, outputFormat: 'hex' });

    assert.notEqual(first.iv, second.iv);
    assert.notEqual(first.ciphertext, second.ciphertext);
  });

  it('rejects tampered ciphertext, IV, or authTag', () => {
    const plaintext = 'Tamper detection test string';
    const encrypted = encryptLabPlaintext({ plaintext, outputFormat: 'hex' });

    const flippedChar = encrypted.ciphertext[0] === 'a' ? 'b' : 'a';
    const tamperedCiphertext = `${flippedChar}${encrypted.ciphertext.slice(1)}`;

    assert.throws(
      () =>
        decryptLabCiphertext({
          ciphertext: tamperedCiphertext,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          inputFormat: 'hex',
        }),
      /authentication failed/i
    );

    const flippedTagChar = encrypted.authTag[0] === '0' ? '1' : '0';
    assert.throws(
      () =>
        decryptLabCiphertext({
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          authTag: `${flippedTagChar}${encrypted.authTag.slice(1)}`,
          inputFormat: 'hex',
        }),
      /authentication failed/i
    );
  });

  it('enforces plaintext presence and maximum 64 KB size limit', () => {
    assert.throws(() => encryptLabPlaintext({ plaintext: '' }), /cannot be empty/i);

    const oversized = 'A'.repeat(MAX_LAB_PLAINTEXT_BYTES + 1);
    assert.throws(() => encryptLabPlaintext({ plaintext: oversized }), /exceeds the/i);
  });
});

const hasMongoUri = Boolean(process.env.MONGO_URI);

describe('Encryption Lab API Endpoints', { skip: !hasMongoUri }, () => {
  let app;
  let mongoose;
  let User;
  let server;
  let baseUrl;
  let prevJwtSecret;
  let prevFileKey;

  const testEmail = `sv.lab.${Date.now()}-${crypto.randomBytes(3).toString('hex')}@example.com`;
  const testPassword = 'StrongLabPassword123!';
  const jar = createCookieJar();

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    prevFileKey = process.env.FILE_ENCRYPTION_KEY;

    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
      process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    }
    if (
      !process.env.FILE_ENCRYPTION_KEY ||
      !/^[0-9a-fA-F]{64}$/.test(process.env.FILE_ENCRYPTION_KEY)
    ) {
      process.env.FILE_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    }

    ({ default: app } = await import('../src/app.js'));
    ({ default: mongoose } = await import('mongoose'));
    const { connectDatabase } = await import('../src/config/database.js');
    ({ default: User } = await import('../src/models/User.js'));

    await connectDatabase();

    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;

    const reg = await csrfRequest(baseUrl, jar, '/auth/register', {
      origin: testOrigin,
      json: { name: 'Lab Tester', email: testEmail, password: testPassword },
    });
    assert.equal(reg.status, 201, `Registration failed: ${reg.text}`);
  });

  after(async () => {
    try {
      if (User) {
        await User.deleteOne({ email: testEmail });
      }
    } finally {
      if (server) {
        server.closeAllConnections?.();
        await new Promise((resolve) => server.close(resolve));
      }
      if (mongoose?.connection && mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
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
    }
  });

  it('requires authentication for encrypt and decrypt endpoints', async () => {
    const anonymousJar = createCookieJar();

    const encRes = await csrfRequest(baseUrl, anonymousJar, '/encryption-lab/encrypt', {
      origin: testOrigin,
      json: { plaintext: 'blocked' },
    });
    assert.equal(encRes.status, 401);

    const decRes = await csrfRequest(baseUrl, anonymousJar, '/encryption-lab/decrypt', {
      origin: testOrigin,
      json: { ciphertext: 'aa', iv: '0'.repeat(24), authTag: '0'.repeat(32) },
    });
    assert.equal(decRes.status, 401);
  });

  it('encrypts, decrypts, and rejects tampered ciphertext via authenticated API', async () => {
    const plaintext = 'University Semester Project - AES-256-GCM Lab Check';

    const encRes = await csrfRequest(baseUrl, jar, '/encryption-lab/encrypt', {
      origin: testOrigin,
      json: { plaintext, outputFormat: 'hex' },
    });
    assert.equal(encRes.status, 200, `Encrypt failed: ${encRes.text}`);
    const { ciphertext, iv, authTag } = encRes.json.data;
    assert.notEqual(ciphertext, plaintext);
    assert.equal(encRes.text.includes(process.env.FILE_ENCRYPTION_KEY), false);

    const decRes = await csrfRequest(baseUrl, jar, '/encryption-lab/decrypt', {
      origin: testOrigin,
      json: { ciphertext, iv, authTag, inputFormat: 'hex' },
    });
    assert.equal(decRes.status, 200, `Decrypt failed: ${decRes.text}`);
    assert.equal(decRes.json.data.plaintext, plaintext);

    const flipped = ciphertext[0] === 'a' ? 'b' : 'a';
    const tamperedRes = await csrfRequest(baseUrl, jar, '/encryption-lab/decrypt', {
      origin: testOrigin,
      json: {
        ciphertext: `${flipped}${ciphertext.slice(1)}`,
        iv,
        authTag,
        inputFormat: 'hex',
      },
    });
    assert.equal(tamperedRes.status, 400);
    assert.match(tamperedRes.json?.message || '', /authentication failed/i);
  });
});
