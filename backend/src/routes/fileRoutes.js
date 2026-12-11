import { Router } from 'express';
import {
  deleteFile,
  downloadEncryptedFile,
  downloadFile,
  getFiles,
  uploadFile,
} from '../controllers/fileController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadSingleFile } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(requireAuth);

router.post('/upload', uploadSingleFile, uploadFile);
router.get('/', getFiles);
router.get('/:id/download', downloadFile);
router.get('/:id/download-encrypted', downloadEncryptedFile);
router.delete('/:id', deleteFile);

export default router;
