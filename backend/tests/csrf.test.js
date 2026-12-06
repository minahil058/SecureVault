import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import dotenv from 'dotenv';
import {
  createCookieJar,
  csrfRequest,
  fetchCsrfToken,
  requestJson,
  safeRequest,
  unsafeRequest,
} from './helpers/csrfClient.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env') });

const hasMongoUri = Boolean(process.env.MONGO_URI);
const testOrigin = (process.env.CORS_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');
const previousJwtSecret = process.env.JWT_SECRET;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
}

const { createCsrfBindingId, createCsrfToken, verifyCsrfToken } = await import(
  '../src/utils/csrf.js'
);

after(() => {
  if (previousJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = previousJwtSecret;
  }
});

describe('Signed CSRF token utility', () => {
  it('accepts a valid signed token bound to a browser and user', () => {
    const bindingId = createCsrfBindingId();
    const { token } = createCsrfToken({
      bindingId,
      userId: 'user-123',
      ttlSeconds: 60,
    });

    const payload = verifyCsrfToken(token, { bindingId, userId: 'user-123' });
    assert.equal(payload.sid, bindingId);
    assert.equal(payload.sub, 'user-123');
    assert.ok(payload.jti);
  });

  it('rejects an expired token', () => {
    const bindingId = createCsrfBindingId();
    const { token } = createCsrfToken({ bindingId, ttlSeconds: -5 });

    assert.throws(
      () => verifyCsrfToken(token, { bindingId }),
      (error) => error.statusCode === 403 && error.code === 'CSRF_TOKEN_EXPIRED'
    );
  });

  it('rejects a tampered signature', () => {
    const bindingId = createCsrfBindingId();
    const { token } = createCsrfToken({ bindingId, ttlSeconds: 60 });
    const [payload, signature] = token.split('.');
    const flipped = signature[0] === 'a' ? 'b' : 'a';

    assert.throws(
      () => verifyCsrfToken(`${payload}.${flipped}${signature.slice(1)}`, { bindingId }),
      (error) => error.statusCode === 403 && error.code === 'CSRF_TOKEN_INVALID'
    );
  });

  it('rejects a token bound to a different browser binding', () => {
    const tokenBinding = createCsrfBindingId();
    const otherBinding = createCsrfBindingId();
    const { token } = createCsrfToken({ bindingId: tokenBinding, ttlSeconds: 60 });

    assert.throws(
      () => verifyCsrfToken(token, { bindingId: otherBinding }),
      (error) => error.statusCode === 403 && error.code === 'CSRF_TOKEN_INVALID'
    );
  });

  it('rejects a token bound to a different authenticated user', () => {
    const bindingId = createCsrfBindingId();
    const { token } = createCsrfToken({
      bindingId,
      userId: 'user-a',
      ttlSeconds: 60,
    });

    assert.throws(
      () => verifyCsrfToken(token, { bindingId, userId: 'user-b' }),
      (error) => error.statusCode === 403 && error.code === 'CSRF_TOKEN_INVALID'
    );
  });
});

describe('CSRF API protection', { skip: !hasMongoUri }, () => {
  let app;
  let mongoose;
  let User;
  let csrfCookieName;
  let server;
  let baseUrl;

  const jar = createCookieJar();
  const email = `sv.csrf.${Date.now()}-${crypto.randomBytes(4).toString('hex')}@example.com`;
  const password = 'StrongCsrfPassword123!';

  before(async () => {
    if (
      !process.env.FILE_ENCRYPTION_KEY ||
      !/^[0-9a-fA-F]{64}$/.test(process.env.FILE_ENCRYPTION_KEY)
    ) {
      process.env.FILE_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    }

    ({ default: app } = await import('../src/app.js'));
    ({ default: mongoose } = await import('mongoose'));
    const { connectDatabase } = await import('../src/config/database.js');
    const { env } = await import('../src/config/env.js');
    ({ default: User } = await import('../src/models/User.js'));

    csrfCookieName = env.csrfCookieName;
    await connectDatabase();

    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;
  });

  after(async () => {
    try {
      if (User) {
        await User.deleteOne({ email });
      }
    } finally {
      if (server) {
        server.closeAllConnections?.();
        await new Promise((resolve) => server.close(resolve));
      }
      if (mongoose?.connection && mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  it('keeps safe GET requests working without CSRF or Origin headers', async () => {
    const health = await requestJson(baseUrl, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.json?.success, true);
    assert.equal(health.json?.data?.service, 'SecureVault API');
  });

  it('issues a signed token and an HttpOnly browser-binding cookie', async () => {
    const response = await requestJson(baseUrl, '/csrf/token', {
      headers: { Origin: testOrigin },
    });

    assert.equal(response.status, 200);
    assert.ok(response.json?.data?.csrfToken);
    assert.equal(response.json?.data?.headerName, 'X-CSRF-Token');
    assert.ok(response.json?.data?.expiresAt);

    jar.absorb(response.headers);
    assert.match(jar.get(csrfCookieName) || '', /^[0-9a-f]{64}$/);
  });

  it('rejects an unsafe request with no CSRF token', async () => {
    const response = await unsafeRequest(baseUrl, jar, '/auth/login', {
      origin: testOrigin,
      json: { email, password },
    });

    assert.equal(response.status, 403);
    assert.equal(response.json?.code, 'CSRF_TOKEN_MISSING');
  });

  it('rejects invalid and expired CSRF tokens', async () => {
    await fetchCsrfToken(baseUrl, jar, testOrigin);

    const invalid = await unsafeRequest(baseUrl, jar, '/auth/login', {
      origin: testOrigin,
      token: 'not-a-valid-token',
      json: { email, password },
    });
    assert.equal(invalid.status, 403);
    assert.equal(invalid.json?.code, 'CSRF_TOKEN_INVALID');

    const bindingId = jar.get(csrfCookieName);
    assert.ok(bindingId);
    const { token: expiredToken } = createCsrfToken({ bindingId, ttlSeconds: -5 });

    const expired = await unsafeRequest(baseUrl, jar, '/auth/login', {
      origin: testOrigin,
      token: expiredToken,
      json: { email, password },
    });
    assert.equal(expired.status, 403);
    assert.equal(expired.json?.code, 'CSRF_TOKEN_EXPIRED');
  });

  it('rejects an invalid Origin even when the token is valid', async () => {
    const token = await fetchCsrfToken(baseUrl, jar, testOrigin);

    const response = await unsafeRequest(baseUrl, jar, '/auth/login', {
      origin: 'https://evil.example',
      token,
      json: { email, password },
    });

    assert.equal(response.status, 403);
    assert.equal(response.json?.code, 'CSRF_ORIGIN_INVALID');
  });

  it('rejects a valid token issued for a different browser binding', async () => {
    const otherJar = createCookieJar();
    const otherToken = await fetchCsrfToken(baseUrl, otherJar, testOrigin);

    const response = await unsafeRequest(baseUrl, jar, '/auth/login', {
      origin: testOrigin,
      token: otherToken,
      json: { email, password },
    });

    assert.equal(response.status, 403);
    assert.equal(response.json?.code, 'CSRF_TOKEN_INVALID');
  });

  it('registers, restores, logs out and logs in with CSRF protection', async () => {
    const register = await csrfRequest(baseUrl, jar, '/auth/register', {
      origin: testOrigin,
      json: { name: 'CSRF Tester', email, password },
    });
    assert.equal(register.status, 201, `Registration failed: ${register.text}`);

    const me = await safeRequest(baseUrl, jar, '/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.json?.data?.user?.email, email);

    const anonymousTokenResponse = await requestJson(baseUrl, '/csrf/token', {
      headers: {
        Origin: testOrigin,
        Cookie: `${csrfCookieName}=${jar.get(csrfCookieName)}`,
      },
    });
    const anonymousToken = anonymousTokenResponse.json?.data?.csrfToken;
    assert.ok(anonymousToken);

    const form = new FormData();
    form.append('file', new Blob(['csrf-bound-upload'], { type: 'text/plain' }), 'csrf.txt');
    const userBindingRejected = await unsafeRequest(baseUrl, jar, '/files/upload', {
      origin: testOrigin,
      token: anonymousToken,
      body: form,
    });
    assert.equal(userBindingRejected.status, 403);
    assert.equal(userBindingRejected.json?.code, 'CSRF_TOKEN_INVALID');
    assert.match(userBindingRejected.json?.message || '', /authenticated session/i);

    const logoutToken = await fetchCsrfToken(baseUrl, jar, testOrigin);
    const logout = await unsafeRequest(baseUrl, jar, '/auth/logout', {
      origin: testOrigin,
      token: logoutToken,
    });
    assert.equal(logout.status, 200);
    assert.equal(jar.get(csrfCookieName), undefined);

    const login = await csrfRequest(baseUrl, jar, '/auth/login', {
      origin: testOrigin,
      json: { email, password },
    });
    assert.equal(login.status, 200, `Login failed: ${login.text}`);
  });
});
