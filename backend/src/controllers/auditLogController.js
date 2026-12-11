import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getAuditLogsForUser,
  getAllAuditLogs,
} from '../services/auditLogService.js';

export const getMyAuditLogs = asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 100;
  const logs = await getAuditLogsForUser(req.user.id, limit);
  return sendSuccess(res, 200, 'Audit logs retrieved successfully.', { logs });
});

export const getAllAuditLogsAdmin = asyncHandler(async (_req, res) => {
  const limit = parseInt(_req.query.limit, 10) || 100;
  const logs = await getAllAuditLogs(limit);
  return sendSuccess(res, 200, 'All audit logs retrieved successfully.', { logs });
});