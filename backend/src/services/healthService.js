import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';

export const buildHealthPayload = () => {
  const dbStatus = getDatabaseStatus();

  return {
    service: 'SecureVault API',
    status: 'ok',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      configured: Boolean(env.mongoUri),
      status: dbStatus,
    },
  };
};
