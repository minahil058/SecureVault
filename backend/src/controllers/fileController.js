import {
  deleteOwnedFile,
  getDecryptedFileForOwner,
  listUserFiles,
  storeEncryptedFile,
} from '../services/fileService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildContentDisposition } from '../utils/filePath.js';

export const uploadFile = asyncHandler(async (req, res) => {
  const file = await storeEncryptedFile({
    file: req.file,
    ownerId: req.user.id,
  });

  return sendSuccess(res, 201, 'File encrypted and stored securely.', { file });
});

export const getFiles = asyncHandler(async (req, res) => {
  const files = await listUserFiles(req.user.id);
  return sendSuccess(res, 200, 'Files retrieved successfully.', { files });
});

export const downloadFile = asyncHandler(async (req, res) => {
  const { decryptedBuffer, originalFilename, mimeType } = await getDecryptedFileForOwner({
    fileId: req.params.id,
    ownerId: req.user.id,
  });

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', buildContentDisposition(originalFilename));
  res.setHeader('Content-Length', decryptedBuffer.length);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  return res.status(200).send(decryptedBuffer);
});

export const deleteFile = asyncHandler(async (req, res) => {
  const result = await deleteOwnedFile({
    fileId: req.params.id,
    ownerId: req.user.id,
  });

  return sendSuccess(res, 200, 'File deleted successfully.', result);
});
