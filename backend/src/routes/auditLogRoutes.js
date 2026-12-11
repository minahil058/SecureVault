import { Router } from 'express';
import {
  getMyAuditLogs,
  getAllAuditLogsAdmin,
} from '../controllers/auditLogController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/my-logs', requireAuth, getMyAuditLogs);

export default router;