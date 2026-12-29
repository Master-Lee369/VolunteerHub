import type {Request, Response, NextFunction} from 'express';
import jwt from 'jsonwebtoken';
import {getJwtSecret} from '../config/env.ts';
import {isDatabaseConnected} from '../config/db.ts';
import {User, type UserRole} from '../models/index.ts';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

interface JwtPayload {
  sub: string;
  role: UserRole;
}

/**
 * Verifies Authorization: Bearer <token>, loads the current user from MongoDB,
 * and attaches a safe user snapshot onto req.user.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({message: 'Authentication required.'});
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({message: 'Authentication token is missing.'});
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    }) as JwtPayload;

    if (!decoded?.sub || typeof decoded.sub !== 'string') {
      res.status(401).json({message: 'Invalid authentication token.'});
      return;
    }

    if (!isDatabaseConnected()) {
      res.status(503).json({message: 'Database is not connected.'});
      return;
    }

    const user = await User.findById(decoded.sub).select('name email role createdAt updatedAt');
    if (!user) {
      res.status(401).json({message: 'Account not found or no longer active.'});
      return;
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({message: 'Session expired. Please log in again.'});
      return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
      res.status(401).json({message: 'Invalid authentication token.'});
      return;
    }
    next(err);
  }
}

/**
 * Restricts a route to specific user roles (e.g. 'volunteer', 'coordinator').
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({message: 'Authentication required.'});
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({message: 'You do not have permission to access this resource.'});
      return;
    }
    next();
  };
}
