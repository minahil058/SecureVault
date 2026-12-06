import {
  decryptLabCiphertext,
  encryptLabPlaintext,
} from '../services/encryptionLabService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const encryptText = asyncHandler(async (req, res) => {
  const result = encryptLabPlaintext(req.body || {});
  return sendSuccess(res, 200, 'Plaintext encrypted with AES-256-GCM.', result);
});

export const decryptText = asyncHandler(async (req, res) => {
  const result = decryptLabCiphertext(req.body || {});
  return sendSuccess(res, 200, 'Ciphertext verified and decrypted successfully.', result);
});
