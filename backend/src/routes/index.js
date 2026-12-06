import { Router } from 'express';
import authRoutes from './authRoutes.js';
import csrfRoutes from './csrfRoutes.js';
import encryptionLabRoutes from './encryptionLabRoutes.js';
import fileRoutes from './fileRoutes.js';
import healthRoutes from './healthRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/csrf', csrfRoutes);
router.use('/auth', authRoutes);
router.use('/files', fileRoutes);
router.use('/encryption-lab', encryptionLabRoutes);

export default router;
