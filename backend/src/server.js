import app from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { ensureStorageDirectory } from './utils/storage.js';

const startServer = async () => {
  try {
    await ensureStorageDirectory();
    await connectDatabase();

    app.listen(env.port, () => {
      console.log(
        `[server] SecureVault API listening on http://localhost:${env.port} (${env.nodeEnv})`
      );
      console.log(`[server] Private storage directory: ${env.storageDir}`);
    });
  } catch (error) {
    console.error(`[server] Failed to start: ${error.message}`);
    process.exit(1);
  }
};

startServer();
