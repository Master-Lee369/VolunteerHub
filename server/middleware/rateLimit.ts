import rateLimit from 'express-rate-limit';
import type {AuthenticatedRequest} from './auth.ts';

/**
 * Basic rate limiter applied to authentication endpoints to deter brute-force attempts.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {message: 'Too many authentication attempts. Please try again in a few minutes.'},
});

/**
 * Per-user rate limiter for sending application messages (20 messages per minute).
 */
export const messageRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authReq = req as AuthenticatedRequest;
    return authReq.user?.id ? `user:${authReq.user.id}` : req.ip || 'anonymous';
  },
  validate: {keyGeneratorIpFallback: false},
  message: {message: 'You are sending messages too quickly. Please wait a minute and try again.'},
});
