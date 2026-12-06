import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export const getDatabaseStatus = () => {
  return READY_STATES[mongoose.connection.readyState] || 'unknown';
};

const normalizeMongoUri = (uri) => {
  // Guard against accidental trailing backslashes in Atlas query params (e.g. w=majority\)
  return uri.trim().replace(/([?&]w=majority)\\+(&|$)/i, '$1$2');
};

export const connectDatabase = async () => {
  if (!env.mongoUri) {
    console.warn(
      '[database] MONGO_URI is not set in environment variables. Skipping MongoDB connection.'
    );
    return false;
  }

  try {
    await mongoose.connect(normalizeMongoUri(env.mongoUri));
    console.log(`[database] Connected to MongoDB (${mongoose.connection.host})`);
    return true;
  } catch (error) {
    console.error(`[database] MongoDB connection error: ${error.message}`);
    throw error;
  }
};
