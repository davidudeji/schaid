import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from './errors.js';

export interface AuthContext {
  userId: string;
  institutionId?: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function requireAuth(request: Request, _response: Response, next: NextFunction) {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new ApiError(500, 'CONFIGURATION_ERROR', 'Authentication is not configured.'));
    return;
  }
  try {
    const payload = jwt.verify(authorization.slice(7), secret);
    if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
      throw new Error('Invalid subject');
    }
    request.auth = {
      userId: payload.sub,
      institutionId: typeof payload.institutionId === 'string' ? payload.institutionId : undefined,
      permissions: Array.isArray(payload.permissions)
        ? payload.permissions.filter((permission): permission is string => typeof permission === 'string')
        : [],
    };
    next();
  } catch {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is invalid or expired.'));
  }
}

export function requirePermission(permission: string) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.auth?.permissions.includes(permission)) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}

export function requireInstitution(request: Request, _response: Response, next: NextFunction) {
  if (!request.auth?.institutionId) {
    next(new ApiError(400, 'TENANT_REQUIRED', 'Select an active institution before this request.'));
    return;
  }
  next();
}
