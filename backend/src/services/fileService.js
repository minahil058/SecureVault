import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import VaultFile from '../models/VaultFile.js';
import AuditLog from '../models/AuditLog.js';
import { AppError } from '../utils/AppError.js';
import { decryptBuffer, encryptBuffer } from '../utils/fileCrypto.js';
import {
  generateStoredFilename,
  resolveSafeStoragePath,
  sanitizeOriginalFilename,
} from '../utils/filePath.js';
import { ensureStorageDirectory } from '../utils/storage.js';

const logIntegrityFailure = async (fileId, ownerId, clientInfo = null) => {
  try {
    await AuditLog.create({
      eventType: 'FILE_INTEGRITY_FAILURE',
      userId: ownerId,
      email: null,
      outcome: 'failure',
      ipAddress: clientInfo?.ipAddress || null,
      userAgent: clientInfo?.userAgent || null,
      safeMetadata: {
        fileId,
        action: 'integrity_verification_failed',
        reason: 'decrypted_content_hash_mismatch',
      },
    });
  } catch (error) {
    console.error('[audit] Failed to write integrity failure log:', error.message);
  }
};

const findOwnedFileOrThrow = async (fileId, ownerId) => {
  if (!mongoose.Types.ObjectId.isValid(fileId)) {
    throw new AppError(400, 'Invalid file ID format.');
  }

  const vaultFile = await VaultFile.findById(fileId);
  if (!vaultFile) {
    throw new AppError(404, 'File not found.');
  }

  if (vaultFile.owner.toString() !== ownerId) {
    throw new AppError(403, 'You do not have permission to access this file.');
  }

  return vaultFile;
};

export const storeEncryptedFile = async ({ file, ownerId }) => {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError(400, 'A non-empty file upload under the "file" field is required.');
  }

  const originalFilename = sanitizeOriginalFilename(file.originalname);
  const mimeType =
    typeof file.mimetype === 'string' && file.mimetype.trim()
      ? file.mimetype.trim().slice(0, 127)
      : 'application/octet-stream';

  const sha256Hash = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const { encryptedBuffer, iv, authTag } = encryptBuffer(file.buffer);
  const storedFilename = generateStoredFilename();
  const targetPath = resolveSafeStoragePath(storedFilename);

  await ensureStorageDirectory();
  await fs.writeFile(targetPath, encryptedBuffer, { flag: 'wx' });

  try {
    const vaultFile = await VaultFile.create({
      originalFilename,
      storedFilename,
      mimeType,
      sha256Hash,
      size: file.buffer.length,
      iv,
      authTag,
      owner: ownerId,
    });

    return vaultFile.toPublicMetadata();
  } catch (error) {
    await fs.unlink(targetPath).catch(() => {});
    throw error;
  }
};

export const listUserFiles = async (ownerId) => {
  const files = await VaultFile.find({ owner: ownerId }).sort({ createdAt: -1 });
  return files.map((file) => file.toPublicMetadata());
};

export const getDecryptedFileForOwner = async ({ fileId, ownerId }) => {
  const vaultFile = await findOwnedFileOrThrow(fileId, ownerId);
  const targetPath = resolveSafeStoragePath(vaultFile.storedFilename);

  let encryptedBuffer;
  try {
    encryptedBuffer = await fs.readFile(targetPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new AppError(404, 'Encrypted file payload is missing from storage.');
    }
    throw error;
  }

  const decryptedBuffer = decryptBuffer(encryptedBuffer, vaultFile.iv, vaultFile.authTag);

  const computedHash = crypto.createHash('sha256').update(decryptedBuffer).digest('hex');
  if (computedHash !== vaultFile.sha256Hash) {
    await logIntegrityFailure(fileId, ownerId);
    throw new AppError(
      500,
      'File integrity verification failed: decrypted content does not match the stored SHA-256 hash.',
      'FILE_INTEGRITY_FAILED'
    );
  }

  return {
    decryptedBuffer,
    originalFilename: vaultFile.originalFilename,
    mimeType: vaultFile.mimeType,
  };
};

export const getEncryptedFileForOwner = async ({ fileId, ownerId }) => {
  const vaultFile = await findOwnedFileOrThrow(fileId, ownerId);
  const targetPath = resolveSafeStoragePath(vaultFile.storedFilename);

  let encryptedBuffer;
  try {
    encryptedBuffer = await fs.readFile(targetPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new AppError(404, 'Encrypted file payload is missing from storage.');
    }
    throw error;
  }

  return {
    encryptedBuffer,
    originalFilename: vaultFile.originalFilename,
    mimeType: vaultFile.mimeType,
    iv: vaultFile.iv,
    authTag: vaultFile.authTag,
    sha256Hash: vaultFile.sha256Hash,
  };
};

export const deleteOwnedFile = async ({ fileId, ownerId }) => {
  const vaultFile = await findOwnedFileOrThrow(fileId, ownerId);
  const targetPath = resolveSafeStoragePath(vaultFile.storedFilename);

  try {
    await fs.unlink(targetPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  await VaultFile.deleteOne({ _id: vaultFile._id, owner: ownerId });

  return {
    deletedId: vaultFile._id.toString(),
  };
};
