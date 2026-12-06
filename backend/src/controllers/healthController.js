import { buildHealthPayload } from '../services/healthService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealthStatus = asyncHandler(async (_req, res) => {
  const health = buildHealthPayload();
  return sendSuccess(res, 200, 'SecureVault API is operational', health);
});
