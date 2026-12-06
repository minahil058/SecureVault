import { Router } from 'express';
import { decryptText, encryptText } from '../controllers/encryptionLabController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.post('/encrypt', encryptText);
router.post('/decrypt', decryptText);

export default router;
