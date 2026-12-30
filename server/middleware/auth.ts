import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/crypto.ts';
import { AppError } from '../utils/http.ts';
import { getMemberRole, readDb } from '../db/store.ts';
import { OrganizationRole, type PublicUser } from '../types.ts';
import { sanitizeUser } from '../utils/http.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: PublicUser;
      orgRole?: OrganizationRole;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAccessToken(token);
  if (!payload) {
    next(new AppError(401, 'INVALID_TOKEN', 'Access token is invalid or expired'));
    return;
  }

  readDb((db) => {
    const user = db.users.find((u) => u.id === payload.sub);
    return user ? sanitizeUser(user) : null;
  })
    .then((user) => {
      if (!user) {
        next(new AppError(401, 'UNAUTHORIZED', 'Account no longer exists'));
        return;
      }
      req.user = user;
      next();
    })
    .catch(next);
}

/**
 * Verifies same-origin or allowed frontend origin on cookie-backed state-changing requests.
 */
export function verifyCookieOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) {
    // Allow non-browser or same-origin requests with custom header
    return req.headers['x-requested-with'] === 'FlowBoard';
  }
  try {
    const originHost = new URL(origin).host;
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : '';
    const host = forwardedHost || req.headers.host || '';
    if (originHost === host) return true;
    const allowed = (process.env.CLIENT_ORIGIN || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return allowed.includes(origin);
  } catch {
    return false;
  }
}

export function assertRole(
  actual: OrganizationRole | null,
  allowed: OrganizationRole[]
): void {
  if (!actual) {
    throw new AppError(403, 'FORBIDDEN', 'You do not belong to this workspace');
  }
  if (!allowed.includes(actual)) {
    throw new AppError(403, 'INSUFFICIENT_ROLE', 'You do not have permission for this action');
  }
}

export function requireOrgParam(paramName: string, allowedRoles?: OrganizationRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const orgId = req.params[paramName];
    const user = req.user;
    if (!user || !orgId) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    readDb((db) => {
      const org = db.organizations.find((o) => o.id === orgId);
      if (!org) return { exists: false as const, role: null };
      const role = getMemberRole(db, user.id, orgId);
      return { exists: true as const, role };
    })
      .then(({ exists, role }) => {
        if (!exists || !role) {
          next(new AppError(404, 'NOT_FOUND', 'Workspace not found'));
          return;
        }
        if (allowedRoles && !allowedRoles.includes(role)) {
          next(new AppError(403, 'INSUFFICIENT_ROLE', 'You do not have permission for this action'));
          return;
        }
        req.orgRole = role;
        next();
      })
      .catch(next);
  };
}
