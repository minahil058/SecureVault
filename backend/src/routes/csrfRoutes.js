import { Router } from 'express';
import { issueCsrfToken } from '../controllers/csrfController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/token', optionalAuth, issueCsrfToken);

export default router;
