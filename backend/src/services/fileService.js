import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import VaultFile from '../models/VaultFile.js';
import { AppError } from '../utils/AppError.js';
import { decryptBuffer, encryptBuffer } from '../utils/fileCrypto.js';
import {
  generateStoredFilename,
  resolveSafeStoragePath,
  sanitizeOriginalFilename,
} from '../utils/filePath.js';
import { ensureStorageDirectory } from '../utils/storage.js';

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

  return {
    decryptedBuffer,
    originalFilename: vaultFile.originalFilename,
    mimeType: vaultFile.mimeType,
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
