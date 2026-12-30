import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { env, REFRESH_COOKIE_NAME } from '../../config/env.ts';
import { readDb, withTransaction } from '../../db/store.ts';
import { requireAuth, verifyCookieOrigin } from '../../middleware/auth.ts';
import { OrganizationRole, TaskPriority, TaskStatus } from '../../types.ts';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  toSlug,
  verifyPassword,
} from '../../utils/crypto.ts';
import { AppError, asyncHandler, sanitizeUser, sendSuccess } from '../../utils/http.ts';

const router = Router();

const AVATAR_COLORS = ['#3142C7', '#0F766E', '#B45309', '#6D28D9', '#0369A1', '#BE123C'];

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  workspaceName: z.string().trim().min(2).max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

function setRefreshCookie(res: Response, token: string): void {
  const maxAge = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/v1/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`
  );
}

function clearRefreshCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${REFRESH_COOKIE_NAME}=; Path=/api/v1/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function buildRefreshRecord(userId: string, rawToken: string) {
  const expiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  return {
    id: crypto.randomUUID(),
    userId,
    tokenHash: hashToken(rawToken),
    expiresAt,
    createdAt: new Date().toISOString(),
  };
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const email = input.email.toLowerCase();

    const { user, refreshToken } = await withTransaction((db) => {
      const existing = db.users.find((u) => u.email.toLowerCase() === email);
      if (existing) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
      }

      const now = new Date().toISOString();
      const userId = crypto.randomUUID();
      const newUser = {
        id: userId,
        name: input.name,
        email,
        passwordHash: hashPassword(input.password),
        avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
        title: 'Engineer',
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);

      // Provision initial isolated workspace + starter project transactionally
      const orgName = input.workspaceName?.trim() || `${input.name.split(' ')[0]}'s Workspace`;
      const baseSlug = toSlug(orgName) || 'workspace';
      let slug = baseSlug;
      let suffix = 1;
      while (db.organizations.some((o) => o.slug === slug)) {
        slug = `${baseSlug}-${suffix++}`;
      }

      const orgId = crypto.randomUUID();
      db.organizations.push({
        id: orgId,
        name: orgName,
        slug,
        createdAt: now,
        updatedAt: now,
      });

      db.memberships.push({
        id: crypto.randomUUID(),
        userId,
        organizationId: orgId,
        role: OrganizationRole.OWNER,
        createdAt: now,
        updatedAt: now,
      });

      const labelFeature = crypto.randomUUID();
      const labelBug = crypto.randomUUID();
      db.labels.push(
        { id: labelFeature, organizationId: orgId, name: 'Feature', color: '#2563EB', createdAt: now },
        { id: labelBug, organizationId: orgId, name: 'Bug', color: '#B91C1C', createdAt: now }
      );

      const projectId = crypto.randomUUID();
      db.projects.push({
        id: projectId,
        organizationId: orgId,
        name: 'Getting Started',
        key: 'FLOW',
        description: 'Your first workspace project. Move tasks across columns to try optimistic updates.',
        nextIssueNumber: 3,
        createdAt: now,
        updatedAt: now,
      });

      const task1Id = crypto.randomUUID();
      const task2Id = crypto.randomUUID();
      db.tasks.push(
        {
          id: task1Id,
          organizationId: orgId,
          projectId,
          issueNumber: 1,
          issueKey: 'FLOW-1',
          title: 'Explore the Kanban board',
          description: 'Drag this task to In Progress or open the drawer to add comments and labels.',
          status: TaskStatus.TODO,
          priority: TaskPriority.MEDIUM,
          position: 1000,
          version: 1,
          dueDate: new Date(Date.now() + 2 * 86400 * 1000).toISOString(),
          creatorId: userId,
          assigneeId: userId,
          labelIds: [labelFeature],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: task2Id,
          organizationId: orgId,
          projectId,
          issueNumber: 2,
          issueKey: 'FLOW-2',
          title: 'Invite teammates in Team settings',
          description: 'Assign roles (OWNER, ADMIN, MEMBER) to enforce workspace access control.',
          status: TaskStatus.IN_PROGRESS,
          priority: TaskPriority.LOW,
          position: 1000,
          version: 1,
          dueDate: null,
          creatorId: userId,
          assigneeId: userId,
          labelIds: [],
          createdAt: now,
          updatedAt: now,
        }
      );

      db.activities.push({
        id: crypto.randomUUID(),
        taskId: task1Id,
        organizationId: orgId,
        projectId,
        actorId: userId,
        action: 'task.created',
        metadata: { issueKey: 'FLOW-1', title: 'Explore the Kanban board' },
        createdAt: now,
      });

      const rawRefresh = generateOpaqueToken();
      db.refreshTokens.push(buildRefreshRecord(userId, rawRefresh));

      return { user: sanitizeUser(newUser), refreshToken: rawRefresh };
    });

    const accessToken = signAccessToken(user);
    setRefreshCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 201, 'Account created');
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const email = input.email.toLowerCase();

    const { user, refreshToken } = await withTransaction((db) => {
      const found = db.users.find((u) => u.email.toLowerCase() === email);
      if (!found || !verifyPassword(input.password, found.passwordHash)) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }
      const rawRefresh = generateOpaqueToken();
      db.refreshTokens.push(buildRefreshRecord(found.id, rawRefresh));
      return { user: sanitizeUser(found), refreshToken: rawRefresh };
    });

    const accessToken = signAccessToken(user);
    setRefreshCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 200, 'Signed in');
  })
);

// Dedicated portfolio demo session endpoint (issues a real signed JWT without exposing passwords)
router.post(
  '/demo',
  asyncHandler(async (_req, res) => {
    const { user, refreshToken } = await withTransaction((db) => {
      const demoUser = db.users.find((u) => u.email === 'alex@flowboard.app' && u.isDemo);
      if (!demoUser) {
        throw new AppError(404, 'DEMO_UNAVAILABLE', 'Demo workspace is not available');
      }
      const rawRefresh = generateOpaqueToken();
      db.refreshTokens.push(buildRefreshRecord(demoUser.id, rawRefresh));
      return { user: sanitizeUser(demoUser), refreshToken: rawRefresh };
    });

    const accessToken = signAccessToken(user);
    setRefreshCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 200, 'Signed into demo workspace');
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    if (!verifyCookieOrigin(req)) {
      throw new AppError(403, 'FORBIDDEN_ORIGIN', 'Invalid request origin');
    }
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (typeof rawToken !== 'string' || !rawToken) {
      throw new AppError(401, 'NO_REFRESH_TOKEN', 'Session expired');
    }

    const tokenHash = hashToken(rawToken);
    const { user, nextRefresh } = await withTransaction((db) => {
      const nowMs = Date.now();
      // Prune expired tokens
      db.refreshTokens = db.refreshTokens.filter((t) => new Date(t.expiresAt).getTime() > nowMs);

      const idx = db.refreshTokens.findIndex((t) => t.tokenHash === tokenHash);
      if (idx === -1) {
        throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Session invalid or expired');
      }
      const record = db.refreshTokens[idx];
      // Rotate token
      db.refreshTokens.splice(idx, 1);

      const foundUser = db.users.find((u) => u.id === record.userId);
      if (!foundUser) {
        throw new AppError(401, 'UNAUTHORIZED', 'Account not found');
      }
      const rotated = generateOpaqueToken();
      db.refreshTokens.push(buildRefreshRecord(foundUser.id, rotated));
      return { user: sanitizeUser(foundUser), nextRefresh: rotated };
    });

    const accessToken = signAccessToken(user);
    setRefreshCookie(res, nextRefresh);
    sendSuccess(res, { user, accessToken });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    if (!verifyCookieOrigin(req)) {
      throw new AppError(403, 'FORBIDDEN_ORIGIN', 'Invalid request origin');
    }
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (typeof rawToken === 'string' && rawToken) {
      const tokenHash = hashToken(rawToken);
      await withTransaction((db) => {
        db.refreshTokens = db.refreshTokens.filter((t) => t.tokenHash !== tokenHash);
      });
    }
    clearRefreshCookie(res);
    sendSuccess(res, { loggedOut: true }, 200, 'Signed out');
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const organizations = await readDb((db) =>
      db.memberships
        .filter((m) => m.userId === userId)
        .map((m) => {
          const org = db.organizations.find((o) => o.id === m.organizationId);
          return org ? { ...org, role: m.role } : null;
        })
        .filter(Boolean)
    );
    sendSuccess(res, { user: req.user, organizations });
  })
);

export default router;
