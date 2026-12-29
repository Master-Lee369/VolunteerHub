import rateLimit from 'express-rate-limit';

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
