import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { readDb, withTransaction } from '../../db/store.ts';
import { requireAuth, requireOrgParam } from '../../middleware/auth.ts';
import { OrganizationRole, TaskPriority, TaskStatus } from '../../types.ts';
import { toSlug } from '../../utils/crypto.ts';
import { AppError, asyncHandler, sanitizeUser, sendSuccess } from '../../utils/http.ts';

const router = Router();
router.use(requireAuth);

const createOrgSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(64),
});

const addMemberSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email('Valid email required'),
  title: z.string().trim().max(60).optional(),
  role: z.nativeEnum(OrganizationRole).default(OrganizationRole.MEMBER),
});

const updateMemberRoleSchema = z.object({
  role: z.nativeEnum(OrganizationRole),
});

const createLabelSchema = z.object({
  name: z.string().trim().min(1).max(32),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a valid hex code'),
});

const AVATAR_COLORS = ['#3142C7', '#0F766E', '#B45309', '#6D28D9', '#0369A1', '#BE123C'];

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createOrgSchema.parse(req.body);
    const userId = req.user!.id;

    const org = await withTransaction((db) => {
      const now = new Date().toISOString();
      const baseSlug = toSlug(input.name) || 'workspace';
      let slug = baseSlug;
      let i = 1;
      while (db.organizations.some((o) => o.slug === slug)) {
        slug = `${baseSlug}-${i++}`;
      }
      const orgId = crypto.randomUUID();
      const newOrg = {
        id: orgId,
        name: input.name,
        slug,
        createdAt: now,
        updatedAt: now,
      };
      db.organizations.push(newOrg);
      db.memberships.push({
        id: crypto.randomUUID(),
        userId,
        organizationId: orgId,
        role: OrganizationRole.OWNER,
        createdAt: now,
        updatedAt: now,
      });
      return { ...newOrg, role: OrganizationRole.OWNER };
    });

    sendSuccess(res, org, 201, 'Workspace created');
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const orgs = await readDb((db) =>
      db.memberships
        .filter((m) => m.userId === userId)
        .map((m) => {
          const org = db.organizations.find((o) => o.id === m.organizationId);
          if (!org) return null;
          const memberCount = db.memberships.filter((mm) => mm.organizationId === org.id).length;
          const projectCount = db.projects.filter((p) => p.organizationId === org.id).length;
          return { ...org, role: m.role, memberCount, projectCount };
        })
        .filter(Boolean)
    );
    sendSuccess(res, orgs);
  })
);

router.get(
  '/:id',
  requireOrgParam('id'),
  asyncHandler(async (req, res) => {
    const orgId = req.params.id;
    const org = await readDb((db) => {
      const found = db.organizations.find((o) => o.id === orgId);
      if (!found) return null;
      return {
        ...found,
        role: req.orgRole,
        memberCount: db.memberships.filter((m) => m.organizationId === orgId).length,
        projectCount: db.projects.filter((p) => p.organizationId === orgId).length,
      };
    });
    if (!org) throw new AppError(404, 'NOT_FOUND', 'Workspace not found');
    sendSuccess(res, org);
  })
);

router.get(
  '/:id/members',
  requireOrgParam('id'),
  asyncHandler(async (req, res) => {
    const orgId = req.params.id;
    const members = await readDb((db) =>
      db.memberships
        .filter((m) => m.organizationId === orgId)
        .map((m) => {
          const u = db.users.find((user) => user.id === m.userId);
          if (!u) return null;
          return {
            membershipId: m.id,
            userId: u.id,
            role: m.role,
            joinedAt: m.createdAt,
            user: sanitizeUser(u),
          };
        })
        .filter(Boolean)
    );
    sendSuccess(res, members);
  })
);

router.post(
  '/:id/members',
  requireOrgParam('id', [OrganizationRole.OWNER, OrganizationRole.ADMIN]),
  asyncHandler(async (req, res) => {
    const orgId = req.params.id;
    const input = addMemberSchema.parse(req.body);
    const email = input.email.toLowerCase();

    if (input.role === OrganizationRole.OWNER && req.orgRole !== OrganizationRole.OWNER) {
      throw new AppError(403, 'INSUFFICIENT_ROLE', 'Only owners can assign the OWNER role');
    }

    const member = await withTransaction((db) => {
      const now = new Date().toISOString();
      let user = db.users.find((u) => u.email.toLowerCase() === email);
      if (!user) {
        const salt = crypto.randomBytes(16).toString('hex');
        const key = crypto.randomBytes(64).toString('hex');
        user = {
          id: crypto.randomUUID(),
          name: input.name?.trim() || email.split('@')[0].replace(/[._-]+/g, ' '),
          email,
          passwordHash: `${salt}:${key}`,
          avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
          title: input.title?.trim() || 'Collaborator',
          createdAt: now,
          updatedAt: now,
        };
        db.users.push(user);
      }

      const exists = db.memberships.find(
        (m) => m.organizationId === orgId && m.userId === user!.id
      );
      if (exists) {
        throw new AppError(409, 'ALREADY_MEMBER', 'This user is already a member of the workspace');
      }

      const membership = {
        id: crypto.randomUUID(),
        userId: user.id,
        organizationId: orgId,
        role: input.role,
        createdAt: now,
        updatedAt: now,
      };
      db.memberships.push(membership);

      return {
        membershipId: membership.id,
        userId: user.id,
        role: membership.role,
        joinedAt: membership.createdAt,
        user: sanitizeUser(user),
      };
    });

    sendSuccess(res, member, 201, 'Member added');
  })
);

router.patch(
  '/:id/members/:userId',
  requireOrgParam('id', [OrganizationRole.OWNER, OrganizationRole.ADMIN]),
  asyncHandler(async (req, res) => {
    const { id: orgId, userId: targetUserId } = req.params;
    const input = updateMemberRoleSchema.parse(req.body);

    const updated = await withTransaction((db) => {
      const m = db.memberships.find(
        (entry) => entry.organizationId === orgId && entry.userId === targetUserId
      );
      if (!m) {
        throw new AppError(404, 'NOT_FOUND', 'Member not found');
      }
      if (m.role === OrganizationRole.OWNER && req.orgRole !== OrganizationRole.OWNER) {
        throw new AppError(403, 'INSUFFICIENT_ROLE', 'Only owners can modify an owner role');
      }
      if (input.role === OrganizationRole.OWNER && req.orgRole !== OrganizationRole.OWNER) {
        throw new AppError(403, 'INSUFFICIENT_ROLE', 'Only owners can promote a member to owner');
      }
      if (m.role === OrganizationRole.OWNER && input.role !== OrganizationRole.OWNER) {
        const ownerCount = db.memberships.filter(
          (entry) => entry.organizationId === orgId && entry.role === OrganizationRole.OWNER
        ).length;
        if (ownerCount <= 1) {
          throw new AppError(409, 'LAST_OWNER', 'Workspace must retain at least one owner');
        }
      }
      m.role = input.role;
      m.updatedAt = new Date().toISOString();
      const user = db.users.find((u) => u.id === targetUserId)!;
      return {
        membershipId: m.id,
        userId: m.userId,
        role: m.role,
        joinedAt: m.createdAt,
        user: sanitizeUser(user),
      };
    });

    sendSuccess(res, updated, 200, 'Member role updated');
  })
);

// Workspace-scoped Labels
router.get(
  '/:id/labels',
  requireOrgParam('id'),
  asyncHandler(async (req, res) => {
    const orgId = req.params.id;
    const labels = await readDb((db) => db.labels.filter((l) => l.organizationId === orgId));
    sendSuccess(res, labels);
  })
);

router.post(
  '/:id/labels',
  requireOrgParam('id', [OrganizationRole.OWNER, OrganizationRole.ADMIN, OrganizationRole.MEMBER]),
  asyncHandler(async (req, res) => {
    const orgId = req.params.id;
    const input = createLabelSchema.parse(req.body);
    const label = await withTransaction((db) => {
      const exists = db.labels.some(
        (l) => l.organizationId === orgId && l.name.toLowerCase() === input.name.toLowerCase()
      );
      if (exists) {
        throw new AppError(409, 'LABEL_EXISTS', 'A label with this name already exists');
      }
      const created = {
        id: crypto.randomUUID(),
        organizationId: orgId,
        name: input.name,
        color: input.color,
        createdAt: new Date().toISOString(),
      };
      db.labels.push(created);
      return created;
    });
    sendSuccess(res, label, 201, 'Label created');
  })
);

router.delete(
  '/:id/labels/:labelId',
  requireOrgParam('id', [OrganizationRole.OWNER, OrganizationRole.ADMIN]),
  asyncHandler(async (req, res) => {
    const { id: orgId, labelId } = req.params;
    await withTransaction((db) => {
      const idx = db.labels.findIndex((l) => l.id === labelId && l.organizationId === orgId);
      if (idx === -1) throw new AppError(404, 'NOT_FOUND', 'Label not found');
      db.labels.splice(idx, 1);
      for (const task of db.tasks) {
        if (task.organizationId === orgId) {
          task.labelIds = task.labelIds.filter((lid) => lid !== labelId);
        }
      }
    });
    res.status(204).send();
  })
);

// Dashboard Aggregated Metrics (Milestone 9)
router.get(
  '/:id/dashboard',
  requireOrgParam('id'),
  asyncHandler(async (req, res) => {
    const orgId = req.params.id;
    const summary = await readDb((db) => {
      const orgTasks = db.tasks.filter((t) => t.organizationId === orgId);
      const orgProjects = db.projects.filter((p) => p.organizationId === orgId);
      const nowMs = Date.now();

      const byStatus: Record<TaskStatus, number> = {
        [TaskStatus.TODO]: 0,
        [TaskStatus.IN_PROGRESS]: 0,
        [TaskStatus.IN_REVIEW]: 0,
        [TaskStatus.DONE]: 0,
      };
      const byPriority: Record<TaskPriority, number> = {
        [TaskPriority.LOW]: 0,
        [TaskPriority.MEDIUM]: 0,
        [TaskPriority.HIGH]: 0,
        [TaskPriority.URGENT]: 0,
      };
      let overdue = 0;

      for (const t of orgTasks) {
        byStatus[t.status]++;
        byPriority[t.priority]++;
        if (t.status !== TaskStatus.DONE && t.dueDate && new Date(t.dueDate).getTime() < nowMs) {
          overdue++;
        }
      }

      const total = orgTasks.length;
      const done = byStatus[TaskStatus.DONE];
      const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

      const projectMetrics = orgProjects.map((p) => {
        const pTasks = orgTasks.filter((t) => t.projectId === p.id);
        const pDone = pTasks.filter((t) => t.status === TaskStatus.DONE).length;
        const pInProgress = pTasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length;
        const pReview = pTasks.filter((t) => t.status === TaskStatus.IN_REVIEW).length;
        return {
          id: p.id,
          name: p.name,
          key: p.key,
          description: p.description,
          total: pTasks.length,
          done: pDone,
          inProgress: pInProgress,
          inReview: pReview,
          completionRate: pTasks.length > 0 ? Math.round((pDone / pTasks.length) * 100) : 0,
        };
      });

      const recentActivity = db.activities
        .filter((a) => a.organizationId === orgId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 12)
        .map((a) => {
          const actor = db.users.find((u) => u.id === a.actorId);
          return {
            ...a,
            actor: actor ? sanitizeUser(actor) : null,
          };
        });

      return {
        totals: {
          total,
          todo: byStatus[TaskStatus.TODO],
          inProgress: byStatus[TaskStatus.IN_PROGRESS],
          inReview: byStatus[TaskStatus.IN_REVIEW],
          done,
          overdue,
          completionRate,
          projects: orgProjects.length,
          members: db.memberships.filter((m) => m.organizationId === orgId).length,
        },
        byStatus,
        byPriority,
        projects: projectMetrics,
        recentActivity,
      };
    });

    sendSuccess(res, summary);
  })
);

export default router;
