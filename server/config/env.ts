import crypto from 'crypto';
import dotenv from 'dotenv';

// Load .env variables in local development (no-op if variables are already injected)
dotenv.config();

const rawJwtSecret = process.env.JWT_SECRET?.trim();
let warnedMissingSecret = false;

/**
 * Returns the JWT signing secret.
 * Never hard-codes a static secret string; generates an ephemeral CSPRNG secret
 * in memory when JWT_SECRET is not provided so dev boot still works safely.
 */
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  if (rawJwtSecret && rawJwtSecret.length >= 16) {
    return rawJwtSecret;
  }
  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      '[VolunteerHub] JWT_SECRET is unset or shorter than 16 characters; using an ephemeral in-memory secret for this process. Set JWT_SECRET in your environment for persistent sessions.',
    );
  }
  return ephemeralJwtSecret;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PROD: process.env.NODE_ENV === 'production',
  PORT: Number(process.env.PORT) || 3000,
  HOST: '0.0.0.0',
  MONGODB_URI: process.env.MONGODB_URI?.trim() || '',
  APP_URL: process.env.APP_URL?.trim() || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  SEED_ON_START: process.env.SEED_ON_START?.trim().toLowerCase() === 'true',
};
