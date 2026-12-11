import {
  deleteOwnedFile,
  getDecryptedFileForOwner,
  getEncryptedFileForOwner,
  listUserFiles,
  storeEncryptedFile,
} from '../services/fileService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildContentDisposition } from '../utils/filePath.js';
import { logAuditEvent } from '../services/auditLogService.js';

const getClientInfo = (req) => ({
  ipAddress: req.ip || req.connection?.remoteAddress || null,
  userAgent: req.get('User-Agent') || null,
});

export const uploadFile = asyncHandler(async (req, res) => {
  const file = await storeEncryptedFile({
    file: req.file,
    ownerId: req.user.id,
  });

  await logAuditEvent({
    eventType: 'FILE_UPLOAD',
    userId: req.user.id,
    email: req.user.email,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: {
      fileId: file.id,
      originalFilename: file.originalFilename,
      mimeType: file.mimeType,
      size: file.size,
      action: 'file_uploaded',
    },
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

  await logAuditEvent({
    eventType: 'FILE_DOWNLOAD_ORIGINAL',
    userId: req.user.id,
    email: req.user.email,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: {
      fileId: req.params.id,
      originalFilename,
      action: 'original_file_downloaded',
    },
  });

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', buildContentDisposition(originalFilename));
  res.setHeader('Content-Length', decryptedBuffer.length);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  return res.status(200).send(decryptedBuffer);
});

export const downloadEncryptedFile = asyncHandler(async (req, res) => {
  const { encryptedBuffer, originalFilename, mimeType, iv, authTag, sha256Hash } =
    await getEncryptedFileForOwner({
      fileId: req.params.id,
      ownerId: req.user.id,
    });

  await logAuditEvent({
    eventType: 'FILE_DOWNLOAD_ENCRYPTED',
    userId: req.user.id,
    email: req.user.email,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: {
      fileId: req.params.id,
      originalFilename,
      action: 'encrypted_file_exported',
    },
  });

  const encryptedFilename = `${originalFilename}.enc`;

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', buildContentDisposition(encryptedFilename));
  res.setHeader('Content-Length', encryptedBuffer.length);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Encryption-IV', iv);
  res.setHeader('X-Encryption-Auth-Tag', authTag);
  res.setHeader('X-Encryption-SHA256', sha256Hash);
  res.setHeader('X-Original-Filename', originalFilename);

  return res.status(200).send(encryptedBuffer);
});

export const deleteFile = asyncHandler(async (req, res) => {
  const result = await deleteOwnedFile({
    fileId: req.params.id,
    ownerId: req.user.id,
  });

  await logAuditEvent({
    eventType: 'FILE_DELETE',
    userId: req.user.id,
    email: req.user.email,
    outcome: 'success',
    ...getClientInfo(req),
    safeMetadata: {
      deletedFileId: result.deletedId,
      action: 'file_deleted',
    },
  });

  return sendSuccess(res, 200, 'File deleted successfully.', result);
});
