import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { ApiError, notFound } from './errors.js';
import { getPermissionsForRoles, type SchaidStore } from './store.js';

export interface AppAuthContext {
  userId: string;
  institutionId?: string;
  membershipId?: string;
  roleKeys: string[];
  permissions: string[];
  isPlatformAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      appAuth?: AppAuthContext;
    }
  }
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'schaid-dev-jwt-secret-change-in-production-32chars';
}

export function issueAccessToken(payload: AppAuthContext): string {
  return jwt.sign(
    {
      sub: payload.userId,
      institutionId: payload.institutionId,
      membershipId: payload.membershipId,
      roleKeys: payload.roleKeys,
      permissions: payload.permissions,
      isPlatformAdmin: payload.isPlatformAdmin,
    },
    getJwtSecret(),
    { expiresIn: '15m' },
  );
}

export function getRequestId(request: Request): string {
  return request.headers['x-request-id']?.toString() || randomUUID();
}

export function requireAuthMiddleware(store: SchaidStore) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }
    try {
      const decoded = jwt.verify(authHeader.slice(7), getJwtSecret());
      if (typeof decoded !== 'object' || typeof decoded.sub !== 'string') {
        throw new Error('Invalid subject');
      }
      const user = store.users.find((u) => u.id === decoded.sub);
      if (!user) {
        next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is invalid.'));
        return;
      }

      const institutionId = typeof decoded.institutionId === 'string' ? decoded.institutionId : undefined;
      let roleKeys: string[] = [];
      let permissions: string[] = user.isPlatformAdmin ? getPermissionsForRoles(['super_admin']) : [];
      let membershipId: string | undefined;

      if (institutionId) {
        const institution = store.institutions.find((i) => i.id === institutionId);
        if (!institution) {
          next(new ApiError(404, 'NOT_FOUND', 'Institution not found.'));
          return;
        }
        if (institution.status === 'SUSPENDED') {
          next(new ApiError(403, 'INSTITUTION_SUSPENDED', 'This institution is currently suspended.'));
          return;
        }
        const membership = store.memberships.find(
          (m) => m.institutionId === institutionId && m.userId === user.id && m.status === 'ACTIVE',
        );
        if (!membership) {
          next(new ApiError(403, 'MEMBERSHIP_INACTIVE', 'Active institution membership is required.'));
          return;
        }
        membershipId = membership.id;
        roleKeys = membership.roleKeys;
        permissions = Array.from(new Set([...permissions, ...getPermissionsForRoles(membership.roleKeys)]));
      }

      request.appAuth = {
        userId: user.id,
        institutionId,
        membershipId,
        roleKeys,
        permissions,
        isPlatformAdmin: user.isPlatformAdmin,
      };
      next();
    } catch {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication is invalid or expired.'));
    }
  };
}

export function requireTenant(request: Request, _response: Response, next: NextFunction) {
  if (!request.appAuth?.institutionId || !request.appAuth.membershipId) {
    next(new ApiError(400, 'TENANT_REQUIRED', 'Select an active institution before this request.'));
    return;
  }
  next();
}

export function requirePerm(permission: string) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.appAuth?.permissions.includes(permission)) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}

export function requireAnyPerm(permissions: string[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const has = permissions.some((p) => request.appAuth?.permissions.includes(p));
    if (!has) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}

export function recordAudit(
  store: SchaidStore,
  params: {
    institutionId: string;
    actorId?: string;
    action: string;
    entityType: string;
    entityId: string;
    requestId: string;
    reason?: string;
    summary: Record<string, unknown>;
  },
) {
  store.auditEntries.unshift({
    id: `aud_${randomUUID().slice(0, 8)}`,
    institutionId: params.institutionId,
    actorId: params.actorId,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    requestId: params.requestId,
    reason: params.reason,
    summary: params.summary,
    createdAt: new Date().toISOString(),
  });
}

export function pushNotification(
  store: SchaidStore,
  params: { institutionId: string; userId: string; category: string; title: string; body: string },
) {
  store.notifications.unshift({
    id: `not_${randomUUID().slice(0, 8)}`,
    institutionId: params.institutionId,
    userId: params.userId,
    category: params.category,
    title: params.title,
    body: params.body,
    createdAt: new Date().toISOString(),
  });
}

export function tenantOrNotFound<T extends { institutionId: string }>(
  item: T | undefined,
  institutionId: string,
  requestId: string,
): T {
  if (!item || item.institutionId !== institutionId) {
    throw notFound(requestId);
  }
  return item;
}
