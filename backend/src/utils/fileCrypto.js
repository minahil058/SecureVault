import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const ALGORITHM = 'aes-256-gcm';
const KEY_BYTE_LENGTH = 32;
const IV_BYTE_LENGTH = 12;
const AUTH_TAG_BYTE_LENGTH = 16;
const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;

/**
 * Loads and validates the 32-byte AES-256 encryption key from environment config.
 * Never hardcodes fallback keys or leaks key material in errors.
 */
export const getFileEncryptionKey = () => {
  const rawKey = (process.env.FILE_ENCRYPTION_KEY ?? env.fileEncryptionKey ?? '').trim();

  if (!HEX_64_REGEX.test(rawKey)) {
    throw new AppError(
      500,
      'FILE_ENCRYPTION_KEY is missing or invalid. It must be a 64-character hexadecimal string (32 bytes).'
    );
  }

  const keyBuffer = Buffer.from(rawKey, 'hex');
  if (keyBuffer.length !== KEY_BYTE_LENGTH) {
    throw new AppError(500, 'FILE_ENCRYPTION_KEY must decode to exactly 32 bytes.');
  }

  return keyBuffer;
};

/**
 * Encrypts a Buffer using AES-256-GCM with a fresh 12-byte random IV.
 */
export const encryptBuffer = (plaintextBuffer) => {
  if (!Buffer.isBuffer(plaintextBuffer) || plaintextBuffer.length === 0) {
    throw new AppError(400, 'Cannot encrypt an empty file payload.');
  }

  const key = getFileEncryptionKey();
  const iv = crypto.randomBytes(IV_BYTE_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encryptedBuffer = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedBuffer,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
};

/**
 * Decrypts an AES-256-GCM encrypted Buffer and verifies its authentication tag.
 */
export const decryptBuffer = (encryptedBuffer, ivHex, authTagHex) => {
  if (!Buffer.isBuffer(encryptedBuffer)) {
    throw new AppError(500, 'Invalid encrypted file payload.');
  }

  const key = getFileEncryptionKey();

  if (typeof ivHex !== 'string' || typeof authTagHex !== 'string') {
    throw new AppError(500, 'File encryption metadata is incomplete.');
  }

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  if (iv.length !== IV_BYTE_LENGTH || authTag.length !== AUTH_TAG_BYTE_LENGTH) {
    throw new AppError(500, 'File encryption metadata is invalid.');
  }

  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
  } catch {
    throw new AppError(500, 'File decryption or integrity verification failed.');
  }
};
