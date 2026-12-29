import mongoose from 'mongoose';
import {env} from './env.ts';

let isConnecting = false;

/**
 * Connects Mongoose to MongoDB Atlas using MONGODB_URI from the environment.
 * Leaves the HTTP server alive if MONGODB_URI is absent or temporarily unreachable
 * so /api/health can report database status honestly without crashing the preview.
 */
export async function connectDB(): Promise<boolean> {
  if (!env.MONGODB_URI) {
    console.warn(
      '[VolunteerHub] MONGODB_URI is not set. Database endpoints will remain unavailable until configured.',
    );
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    return true;
  }
  if (isConnecting) {
    return false;
  }

  isConnecting = true;
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log('[VolunteerHub] Connected to MongoDB.');
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown MongoDB connection error';
    console.error(`[VolunteerHub] MongoDB connection failed: ${msg}`);
    return false;
  } finally {
    isConnecting = false;
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseState(): 'connected' | 'connecting' | 'disconnecting' | 'disconnected' {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    default:
      return 'disconnected';
  }
}
