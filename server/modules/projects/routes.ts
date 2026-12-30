import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getMemberRole, readDb, withTransaction } from '../../db/store.ts';
import { requireAuth, requireOrgParam } from '../../middleware/auth.ts';
import { OrganizationRole, TaskStatus } from '../../types.ts';
import { toProjectKey } from '../../utils/crypto.ts';
import { AppError, asyncHandler, sendSuccess } from '../../utils/http.ts';

const router = Router();
router.use(requireAuth);

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(64),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,6}$/, 'Key must be 2-6 uppercase letters or digits')
    .optional(),
  description: z.string().trim().max(280).default(''),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(64).optional(),
  description: z.string().trim().max(280).optional(),
});

router.post(
  '/organizations/:orgId/projects',
  requireOrgParam('orgId', [OrganizationRole.OWNER, OrganizationRole.ADMIN, OrganizationRole.MEMBER]),
  asyncHandler(async (req, res) => {
    const orgId = req.params.orgId;
    const input = createProjectSchema.parse(req.body);

    const project = await withTransaction((db) => {
      const baseKey = input.key || toProjectKey(input.name);
      let key = baseKey;
      let suffix = 1;
      while (db.projects.some((p) => p.organizationId === orgId && p.key === key)) {
        if (input.key) {
          throw new AppError(409, 'KEY_TAKEN', `Project key "${input.key}" is already used in this workspace`);
        }
        key = `${baseKey.slice(0, 4)}${suffix++}`;
      }
      const now = new Date().toISOString();
      const created = {
        id: crypto.randomUUID(),
        organizationId: orgId,
        name: input.name,
        key,
        description: input.description,
        nextIssueNumber: 1,
        createdAt: now,
        updatedAt: now,
      };
      db.projects.push(created);
      return { ...created, taskCount: 0, doneCount: 0 };
    });

    sendSuccess(res, project, 201, 'Project created');
  })
);

router.get(
  '/organizations/:orgId/projects',
  requireOrgParam('orgId'),
  asyncHandler(async (req, res) => {
    const orgId = req.params.orgId;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));

    const result = await readDb((db) => {
      const all = db.projects
        .filter((p) => p.organizationId === orgId)
        .map((p) => {
          const pTasks = db.tasks.filter((t) => t.projectId === p.id);
          return {
            ...p,
            taskCount: pTasks.length,
            doneCount: pTasks.filter((t) => t.status === TaskStatus.DONE).length,
          };
        });
      const start = (page - 1) * limit;
      return {
        items: all.slice(start, start + limit),
        page,
        limit,
        total: all.length,
      };
    });

    sendSuccess(res, result);
  })
);

router.get(
  '/projects/:projectId',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user!.id;

    const project = await readDb((db) => {
      const p = db.projects.find((entry) => entry.id === projectId);
      if (!p) return null;
      const role = getMemberRole(db, userId, p.organizationId);
      if (!role) return null;
      const pTasks = db.tasks.filter((t) => t.projectId === p.id);
      return {
        ...p,
        taskCount: pTasks.length,
        doneCount: pTasks.filter((t) => t.status === TaskStatus.DONE).length,
      };
    });

    if (!project) throw new AppError(404, 'NOT_FOUND', 'Project not found');
    sendSuccess(res, project);
  })
);

router.patch(
  '/projects/:projectId',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user!.id;
    const input = updateProjectSchema.parse(req.body);

    const updated = await withTransaction((db) => {
      const p = db.projects.find((entry) => entry.id === projectId);
      if (!p) throw new AppError(404, 'NOT_FOUND', 'Project not found');
      const role = getMemberRole(db, userId, p.organizationId);
      if (!role) throw new AppError(404, 'NOT_FOUND', 'Project not found');
      if (role !== OrganizationRole.OWNER && role !== OrganizationRole.ADMIN) {
        throw new AppError(403, 'INSUFFICIENT_ROLE', 'Only admins or owners can update projects');
      }
      if (input.name !== undefined) p.name = input.name;
      if (input.description !== undefined) p.description = input.description;
      p.updatedAt = new Date().toISOString();
      return p;
    });

    sendSuccess(res, updated, 200, 'Project updated');
  })
);

router.delete(
  '/projects/:projectId',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user!.id;

    await withTransaction((db) => {
      const idx = db.projects.findIndex((entry) => entry.id === projectId);
      if (idx === -1) throw new AppError(404, 'NOT_FOUND', 'Project not found');
      const p = db.projects[idx];
      const role = getMemberRole(db, userId, p.organizationId);
      if (!role) throw new AppError(404, 'NOT_FOUND', 'Project not found');
      if (role !== OrganizationRole.OWNER && role !== OrganizationRole.ADMIN) {
        throw new AppError(403, 'INSUFFICIENT_ROLE', 'Only admins or owners can delete projects');
      }
      db.projects.splice(idx, 1);
      const removedTaskIds = new Set(db.tasks.filter((t) => t.projectId === projectId).map((t) => t.id));
      db.tasks = db.tasks.filter((t) => t.projectId !== projectId);
      db.comments = db.comments.filter((c) => !removedTaskIds.has(c.taskId));
      db.activities = db.activities.filter((a) => a.projectId !== projectId);
    });

    res.status(204).send();
  })
);

export default router;
