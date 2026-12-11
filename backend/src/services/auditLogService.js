import AuditLog from '../models/AuditLog.js';

const SENSITIVE_FIELDS = new Set([
  'password',
  'passwordhash',
  'token',
  'jwt',
  'encryptionkey',
  'fileencryptionkey',
  'csrftoken',
  'filecontents',
  'filecontent',
]);

export const sanitizeMetadata = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return metadata;
  const sanitized = {};
  for (const [key, value] of Object.entries(metadata)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_FIELDS.has(lowerKey)) continue;
    if (key === 'fileContents' || key === 'fileContent') continue;
    sanitized[key] = value;
  }
  return sanitized;
};

export const logAuditEvent = async ({
  eventType,
  userId = null,
  email = null,
  outcome = 'success',
  ipAddress = null,
  userAgent = null,
  safeMetadata = null,
}) => {
  try {
    const sanitizedMetadata = sanitizeMetadata(safeMetadata);
    await AuditLog.create({
      eventType,
      userId,
      email,
      outcome,
      ipAddress,
      userAgent,
      safeMetadata: sanitizedMetadata,
    });
  } catch (error) {
    // Audit logging failures must not break the application
    console.error('[audit] Failed to write audit log:', error.message);
  }
};

export const getAuditLogsForUser = async (userId, limit = 100) => {
  const logs = await AuditLog.find({ userId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .lean();
  return logs.map((log) => ({
    id: log._id.toString(),
    eventType: log.eventType,
    userId: log.userId ? log.userId.toString() : null,
    email: log.email,
    outcome: log.outcome,
    timestamp: log.timestamp,
    safeMetadata: log.safeMetadata,
  }));
};

export const getAllAuditLogs = async (limit = 100) => {
  const logs = await AuditLog.find({})
    .sort({ timestamp: -1 })
    .limit(limit)
    .lean();
  return logs.map((log) => ({
    id: log._id.toString(),
    eventType: log.eventType,
    userId: log.userId ? log.userId.toString() : null,
    email: log.email,
    outcome: log.outcome,
    timestamp: log.timestamp,
    safeMetadata: log.safeMetadata,
  }));
};