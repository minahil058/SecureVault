import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env') });

const hasMongoUri = Boolean(process.env.MONGO_URI);

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
  process.env.JWT_SECRET = 'test-secret-key-for-audit-logging-0000';
}

const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: mongoose } = await import('mongoose');
const { connectDatabase } = await import('../src/config/database.js');
const {
  logAuditEvent,
  sanitizeMetadata,
  getAuditLogsForUser,
  getAllAuditLogs,
} = await import('../src/services/auditLogService.js');

const testEmail = `sv.audit.${Date.now()}@example.com`;

after(async () => {
  try {
    await AuditLog.deleteMany({ email: testEmail });
  } finally {
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
});

describe('Audit Log Sanitization', () => {
  it('does not log passwords, tokens, or encryption keys in safeMetadata', () => {
    const result = sanitizeMetadata({
      action: 'test_action',
      password: 'should-not-be-logged',
      token: 'should-not-be-logged',
      jwt: 'should-not-be-logged',
      fileEncryptionKey: 'should-not-be-logged',
      csrfToken: 'should-not-be-logged',
      fileContents: 'should-not-be-logged',
      safeField: 'this-should-be-logged',
    });

    assert.ok(!result.password, 'Password should be sanitized');
    assert.ok(!result.token, 'Token should be sanitized');
    assert.ok(!result.jwt, 'JWT should be sanitized');
    assert.ok(!result.fileEncryptionKey, 'Encryption key should be sanitized');
    assert.ok(!result.csrfToken, 'CSRF token should be sanitized');
    assert.ok(!result.fileContents, 'File contents should be sanitized');
    assert.ok(result.safeField, 'Safe field should be preserved');
    assert.equal(result.action, 'test_action', 'Action should be preserved');
  });
});

describe('Audit Log Service', { skip: !hasMongoUri }, () => {
  before(async () => {
    await connectDatabase();
  });

  it('creates and retrieves audit logs for a user', async () => {
    const userId = new mongoose.Types.ObjectId();

    await logAuditEvent({
      eventType: 'USER_REGISTRATION',
      userId,
      email: testEmail,
      outcome: 'success',
      safeMetadata: { action: 'account_created' },
    });

    await logAuditEvent({
      eventType: 'FILE_UPLOAD',
      userId,
      email: testEmail,
      outcome: 'success',
      safeMetadata: { action: 'file_uploaded', fileId: 'test-file-id' },
    });

    const logs = await getAuditLogsForUser(userId, 10);
    assert.ok(Array.isArray(logs), 'Should return an array');
    assert.ok(logs.length >= 2, `Expected at least 2 logs, got ${logs.length}`);
  });

  it('filters logs by userId correctly', async () => {
    const otherUserId = new mongoose.Types.ObjectId();
    const targetUserId = new mongoose.Types.ObjectId();

    await logAuditEvent({
      eventType: 'FILE_UPLOAD',
      userId: targetUserId,
      email: testEmail,
      outcome: 'success',
      safeMetadata: { action: 'file_uploaded' },
    });

    const targetLogs = await getAuditLogsForUser(targetUserId, 10);
    const otherLogs = await getAuditLogsForUser(otherUserId, 10);

    assert.ok(targetLogs.length > 0, 'Target user should have logs');
    assert.equal(otherLogs.filter((l) => l.email === testEmail).length, 0, 'Other user should not see target logs');
  });

  it('records outcome correctly for success and failure events', async () => {
    const successId = new mongoose.Types.ObjectId();
    const failureId = new mongoose.Types.ObjectId();

    await logAuditEvent({
      eventType: 'USER_LOGIN',
      userId: successId,
      email: testEmail,
      outcome: 'success',
      safeMetadata: { action: 'login_success' },
    });

    await logAuditEvent({
      eventType: 'FILE_INTEGRITY_FAILURE',
      userId: failureId,
      email: testEmail,
      outcome: 'failure',
      safeMetadata: { action: 'integrity_failed' },
    });

    const logs = await getAllAuditLogs(10);
    const successLog = logs.find((l) => l.userId === successId.toString());
    const failureLog = logs.find((l) => l.userId === failureId.toString());

    assert.ok(successLog, 'Success log should exist');
    assert.equal(successLog.outcome, 'success');
    assert.ok(failureLog, 'Failure log should exist');
    assert.equal(failureLog.outcome, 'failure');
  });
});

describe('Audit Log Model', () => {
  it('validates required fields', async () => {
    const invalidLog = new AuditLog({
      eventType: '',
      outcome: 'invalid_outcome',
    });

    let validationError = null;
    try {
      await invalidLog.validate();
    } catch (error) {
      validationError = error;
    }

    assert.ok(validationError, 'Should have validation error for invalid data');
  });
});