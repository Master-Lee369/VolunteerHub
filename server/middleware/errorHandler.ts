import type {Request, Response, NextFunction} from 'express';
import {ZodError} from 'zod';
import mongoose from 'mongoose';

interface MongoDuplicateError {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

/**
 * Central Express error handler enforcing consistent { message } JSON responses
 * without leaking stack traces or raw database internals.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const message = firstIssue?.message || 'Invalid request data.';
    res.status(400).json({message});
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const firstErr = Object.values(err.errors)[0];
    res.status(400).json({message: firstErr?.message || 'Validation failed.'});
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({message: 'Invalid identifier format.'});
    return;
  }

  const maybeDuplicate = err as MongoDuplicateError;
  if (maybeDuplicate && maybeDuplicate.code === 11000) {
    const field = maybeDuplicate.keyPattern
      ? Object.keys(maybeDuplicate.keyPattern)[0]
      : undefined;
    const message =
      field === 'email'
        ? 'An account with this email already exists.'
        : 'This record already exists.';
    res.status(409).json({message});
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({message: 'Malformed JSON request body.'});
    return;
  }

  const statusCode =
    err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error('[VolunteerHub] Unhandled server error:', err instanceof Error ? err.message : err);
  }

  res.status(statusCode).json({
    message: statusCode >= 500 ? 'Internal server error.' : 'Request could not be completed.',
  });
}
