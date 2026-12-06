import { AppError } from '../utils/AppError.js';
import { decryptBuffer, encryptBuffer, getFileEncryptionKey } from '../utils/fileCrypto.js';

export const MAX_LAB_PLAINTEXT_BYTES = 64 * 1024; // 64 KB
const MAX_LAB_HEX_CHARS = MAX_LAB_PLAINTEXT_BYTES * 2;
const HEX_REGEX = /^[0-9a-fA-F]+$/;
const IV_HEX_REGEX = /^[0-9a-fA-F]{24}$/;
const TAG_HEX_REGEX = /^[0-9a-fA-F]{32}$/;
const BASE64_REGEX = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const normalizeFormat = (format) => {
  if (format === undefined || format === null || format === '') {
    return 'hex';
  }
  if (format === 'hex' || format === 'base64') {
    return format;
  }
  throw new AppError(400, 'Format must be either "hex" or "base64".');
};

const parseCiphertextBuffer = (ciphertext, format) => {
  if (typeof ciphertext !== 'string' || !ciphertext.trim()) {
    throw new AppError(400, 'Ciphertext is required for decryption.');
  }

  const trimmed = ciphertext.trim();

  if (format === 'hex') {
    if (trimmed.length > MAX_LAB_HEX_CHARS) {
      throw new AppError(400, 'Ciphertext exceeds the maximum 64 KB demonstration limit.');
    }
    if (trimmed.length % 2 !== 0 || !HEX_REGEX.test(trimmed)) {
      throw new AppError(400, 'Ciphertext must be a valid even-length hexadecimal string.');
    }
    return Buffer.from(trimmed, 'hex');
  }

  if (!BASE64_REGEX.test(trimmed)) {
    throw new AppError(400, 'Ciphertext must be a valid Base64 string.');
  }

  const decoded = Buffer.from(trimmed, 'base64');
  if (decoded.length === 0 || decoded.length > MAX_LAB_PLAINTEXT_BYTES) {
    throw new AppError(400, 'Ciphertext size is invalid or exceeds the 64 KB demonstration limit.');
  }

  return decoded;
};

export const encryptLabPlaintext = ({ plaintext, outputFormat }) => {
  if (typeof plaintext !== 'string' || plaintext.length === 0) {
    throw new AppError(400, 'Original Plaintext is required and cannot be empty.');
  }

  const format = normalizeFormat(outputFormat);
  const plaintextBuffer = Buffer.from(plaintext, 'utf8');

  if (plaintextBuffer.length > MAX_LAB_PLAINTEXT_BYTES) {
    throw new AppError(
      400,
      `Plaintext exceeds the ${MAX_LAB_PLAINTEXT_BYTES / 1024} KB demonstration limit.`
    );
  }

  const { encryptedBuffer, iv, authTag } = encryptBuffer(plaintextBuffer);

  return {
    algorithm: 'AES-256-GCM',
    format,
    ciphertext: encryptedBuffer.toString(format),
    iv,
    authTag,
    plaintextBytes: plaintextBuffer.length,
    ciphertextBytes: encryptedBuffer.length,
  };
};

export const decryptLabCiphertext = ({ ciphertext, iv, authTag, inputFormat }) => {
  const format = normalizeFormat(inputFormat);

  if (typeof iv !== 'string' || !IV_HEX_REGEX.test(iv.trim())) {
    throw new AppError(400, 'IV must be a 24-character hexadecimal string (12 bytes).');
  }

  if (typeof authTag !== 'string' || !TAG_HEX_REGEX.test(authTag.trim())) {
    throw new AppError(
      400,
      'Authentication tag must be a 32-character hexadecimal string (16 bytes).'
    );
  }

  const encryptedBuffer = parseCiphertextBuffer(ciphertext, format);

  // Ensure server encryption key is configured (throws 500 if missing/invalid)
  getFileEncryptionKey();

  try {
    const decryptedBuffer = decryptBuffer(encryptedBuffer, iv.trim(), authTag.trim());
    return {
      algorithm: 'AES-256-GCM',
      plaintext: decryptedBuffer.toString('utf8'),
      plaintextBytes: decryptedBuffer.length,
    };
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 500 && /FILE_ENCRYPTION_KEY/i.test(error.message)) {
      throw error;
    }
    throw new AppError(
      400,
      'Authentication failed: ciphertext, IV, or authentication tag was tampered with or is invalid.'
    );
  }
};
