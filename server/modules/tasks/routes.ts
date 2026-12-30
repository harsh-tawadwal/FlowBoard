import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getMemberRole, isOrgMember, readDb, withTransaction } from '../../db/store.ts';
import { requireAuth } from '../../middleware/auth.ts';
import { emitProjectEvent } from '../../sockets/index.ts';
import { TaskPriority, TaskStatus, type DatabaseSchema, type TaskRecord } from '../../types.ts';
import { AppError, asyncHandler, sanitizeUser, sendSuccess } from '../../utils/http.ts';

const router = Router();
router.use(requireAuth);

const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(140),
  description: z.string().trim().max(4000).default(''),
  status: z.nativeEnum(TaskStatus).default(TaskStatus.TODO),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  labelIds: z.array(z.string().uuid()).max(8).default([]),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(4000).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  labelIds: z.array(z.string().uuid()).max(8).optional(),
  expectedVersion: z.number().int().positive(),
});

const moveTaskSchema = z.object({
  status: z.nativeEnum(TaskStatus),
  position: z.number().finite(),
  expectedVersion: z.number().int().positive(),
});

const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
});

const PRIORITY_RANK: Record<TaskPriority, number> = {
  [TaskPriority.URGENT]: 4,
  [TaskPriority.HIGH]: 3,
  [TaskPriority.MEDIUM]: 2,
  [TaskPriority.LOW]: 1,
};

function hydrateTask(db: DatabaseSchema, task: TaskRecord) {
  const assignee = task.assigneeId ? db.users.find((u) => u.id === task.assigneeId) : null;
  const creator = db.users.find((u) => u.id === task.creatorId);
  const labels = task.labelIds
    .map((id) => db.labels.find((l) => l.id === id))
    .filter(Boolean);
  const commentCount = db.comments.filter((c) => c.taskId === task.id).length;
  return {
    ...task,
    assignee: assignee ? sanitizeUser(assignee) : null,
    creator: creator ? sanitizeUser(creator) : null,
    labels,
    commentCount,
  };
}

function recordActivity(
  db: DatabaseSchema,
  task: TaskRecord,
  actorId: string,
  action: string,
  metadata: Record<string, unknown> = {}
) {
  const activity = {
    id: crypto.randomUUID(),
    taskId: task.id,
    organizationId: task.organizationId,
    projectId: task.projectId,
    actorId,
    action,
    metadata: { issueKey: task.issueKey, title: task.title, ...metadata },
    createdAt: new Date().toISOString(),
  };
  db.activities.push(activity);
  const actor = db.users.find((u) => u.id === actorId);
  return {
    ...activity,
    actor: actor ? sanitizeUser(actor) : null,
  };
}

router.post(
  '/projects/:projectId/tasks',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user!.id;
    const input = createTaskSchema.parse(req.body);

    const { task, activity, organizationId } = await withTransaction((db) => {
      const project = db.projects.find((p) => p.id === projectId);
      if (!project) throw new AppError(404, 'NOT_FOUND', 'Project not found');
      if (!getMemberRole(db, userId, project.organizationId)) {
        throw new AppError(404, 'NOT_FOUND', 'Project not found');
      }

      if (input.assigneeId && !isOrgMember(db, input.assigneeId, project.organizationId)) {
        throw new AppError(400, 'INVALID_ASSIGNEE', 'Assignee must belong to the same workspace');
      }
      const validLabelIds = input.labelIds.filter((lid) =>
        db.labels.some((l) => l.id === lid && l.organizationId === project.organizationId)
      );

      // Transaction-safe issue number allocation
      const issueNumber = project.nextIssueNumber;
      project.nextIssueNumber = issueNumber + 1;
      project.updatedAt = new Date().toISOString();

      const colTasks = db.tasks.filter(
        (t) => t.projectId === projectId && t.status === input.status
      );
      const maxPos = colTasks.reduce((m, t) => Math.max(m, t.position), 0);
      const now = new Date().toISOString();

      const newTask: TaskRecord = {
        id: crypto.randomUUID(),
        organizationId: project.organizationId,
        projectId,
        issueNumber,
        issueKey: `${project.key}-${issueNumber}`,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        position: maxPos + 1000,
        version: 1,
        dueDate: input.dueDate ?? null,
        creatorId: userId,
        assigneeId: input.assigneeId ?? null,
        labelIds: validLabelIds,
        createdAt: now,
        updatedAt: now,
      };
      db.tasks.push(newTask);

      const act = recordActivity(db, newTask, userId, 'task.created', {
        status: newTask.status,
        priority: newTask.priority,
      });

      return {
        task: hydrateTask(db, newTask),
        activity: act,
        organizationId: project.organizationId,
      };
    });

    // Broadcast only AFTER database transaction commits
    emitProjectEvent(organizationId, projectId, 'task:created', task);
    emitProjectEvent(organizationId, projectId, 'activity:created', activity);

    sendSuccess(res, task, 201, 'Task created');
  })
);

router.get(
  '/projects/:projectId/tasks',
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    const userId = req.user!.id;

    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const priority = typeof req.query.priority === 'string' ? req.query.priority : undefined;
    const assigneeId = typeof req.query.assigneeId === 'string' ? req.query.assigneeId : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'position';
    const cursor = typeof req.query.cursor === 'string' ? Number(req.query.cursor) : 0;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));

    const result = await readDb((db) => {
      const project = db.projects.find((p) => p.id === projectId);
      if (!project || !getMemberRole(db, userId, project.organizationId)) {
        return null;
      }

      let items = db.tasks.filter((t) => t.projectId === projectId);

      if (status && Object.values(TaskStatus).includes(status as TaskStatus)) {
        items = items.filter((t) => t.status === status);
      }
      if (priority && Object.values(TaskPriority).includes(priority as TaskPriority)) {
        items = items.filter((t) => t.priority === priority);
      }
      if (assigneeId === 'unassigned') {
        items = items.filter((t) => t.assigneeId === null);
      } else if (assigneeId) {
        items = items.filter((t) => t.assigneeId === assigneeId);
      }
      if (search) {
        items = items.filter(
          (t) =>
            t.title.toLowerCase().includes(search) ||
            t.issueKey.toLowerCase().includes(search) ||
            t.description.toLowerCase().includes(search)
        );
      }

      switch (sort) {
        case 'priority':
          items.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
          break;
        case 'dueDate':
          items.sort((a, b) => {
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          });
          break;
        case 'newest':
          items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          break;
        case 'updated':
          items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
          break;
        default:
          items.sort((a, b) => a.position - b.position || a.issueNumber - b.issueNumber);
      }

      const startIndex = Number.isFinite(cursor) && cursor > 0 ? cursor : 0;
      const slice = items.slice(startIndex, startIndex + limit);
      const nextCursor = startIndex + limit < items.length ? String(startIndex + limit) : null;

      return {
        items: slice.map((t) => hydrateTask(db, t)),
        total: items.length,
        nextCursor,
      };
    });

    if (!result) throw new AppError(404, 'NOT_FOUND', 'Project not found');
    sendSuccess(res, result);
  })
);

router.get(
  '/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const userId = req.user!.id;

    const data = await readDb((db) => {
      const task = db.tasks.find((t) => t.id === taskId);
      if (!task || !isOrgMember(db, userId, task.organizationId)) return null;
      const comments = db.comments
        .filter((c) => c.taskId === taskId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((c) => {
          const author = db.users.find((u) => u.id === c.authorId);
          return { ...c, author: author ? sanitizeUser(author) : null };
        });
      return {
        ...hydrateTask(db, task),
        comments,
      };
    });

    if (!data) throw new AppError(404, 'NOT_FOUND', 'Task not found');
    sendSuccess(res, data);
  })
);

router.patch(
  '/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const userId = req.user!.id;
    const input = updateTaskSchema.parse(req.body);

    const { task, emittedActivities } = await withTransaction((db) => {
      const found = db.tasks.find((t) => t.id === taskId);
      if (!found || !isOrgMember(db, userId, found.organizationId)) {
        throw new AppError(404, 'NOT_FOUND', 'Task not found');
      }

      // Optimistic concurrency check
      if (found.version !== input.expectedVersion) {
        throw new AppError(
          409,
          'VERSION_CONFLICT',
          'This task was updated by another team member. Refresh to view the latest changes.',
          { currentTask: hydrateTask(db, found) }
        );
      }

      if (input.assigneeId && !isOrgMember(db, input.assigneeId, found.organizationId)) {
        throw new AppError(400, 'INVALID_ASSIGNEE', 'Assignee must belong to the same workspace');
      }

      const activities = [];
      if (input.status !== undefined && input.status !== found.status) {
        const from = found.status;
        found.status = input.status;
        activities.push(
          recordActivity(db, found, userId, 'task.moved', { from, to: input.status })
        );
      }
      if (input.priority !== undefined && input.priority !== found.priority) {
        const from = found.priority;
        found.priority = input.priority;
        activities.push(
          recordActivity(db, found, userId, 'task.priority_changed', { from, to: input.priority })
        );
      }
      if (input.assigneeId !== undefined && input.assigneeId !== found.assigneeId) {
        found.assigneeId = input.assigneeId;
        const nextUser = input.assigneeId ? db.users.find((u) => u.id === input.assigneeId) : null;
        activities.push(
          recordActivity(db, found, userId, 'task.assigned', {
            assigneeName: nextUser ? nextUser.name : 'Unassigned',
          })
        );
      }
      if (input.title !== undefined && input.title !== found.title) {
        found.title = input.title;
        activities.push(recordActivity(db, found, userId, 'task.updated', { field: 'title' }));
      }
      if (input.description !== undefined) {
        found.description = input.description;
      }
      if (input.dueDate !== undefined) {
        found.dueDate = input.dueDate;
      }
      if (input.labelIds !== undefined) {
        found.labelIds = input.labelIds.filter((lid) =>
          db.labels.some((l) => l.id === lid && l.organizationId === found.organizationId)
        );
      }

      found.version += 1;
      found.updatedAt = new Date().toISOString();

      return { task: hydrateTask(db, found), emittedActivities: activities };
    });

    emitProjectEvent(task.organizationId, task.projectId, 'task:updated', task);
    for (const act of emittedActivities) {
      emitProjectEvent(task.organizationId, task.projectId, 'activity:created', act);
    }

    sendSuccess(res, task, 200, 'Task updated');
  })
);

router.patch(
  '/tasks/:taskId/move',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const userId = req.user!.id;
    const input = moveTaskSchema.parse(req.body);

    const { task, activity } = await withTransaction((db) => {
      const found = db.tasks.find((t) => t.id === taskId);
      if (!found || !isOrgMember(db, userId, found.organizationId)) {
        throw new AppError(404, 'NOT_FOUND', 'Task not found');
      }

      // Optimistic concurrency check
      if (found.version !== input.expectedVersion) {
        throw new AppError(
          409,
          'VERSION_CONFLICT',
          'Task was moved by another session. Restoring the latest board state.',
          { currentTask: hydrateTask(db, found) }
        );
      }

      const prevStatus = found.status;
      found.status = input.status;
      found.position = input.position;
      found.version += 1;
      found.updatedAt = new Date().toISOString();

      const act =
        prevStatus !== input.status
          ? recordActivity(db, found, userId, 'task.moved', { from: prevStatus, to: input.status })
          : null;

      return { task: hydrateTask(db, found), activity: act };
    });

    emitProjectEvent(task.organizationId, task.projectId, 'task:moved', task);
    if (activity) {
      emitProjectEvent(task.organizationId, task.projectId, 'activity:created', activity);
    }

    sendSuccess(res, task, 200, 'Task moved');
  })
);

router.delete(
  '/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const userId = req.user!.id;

    const deletedMeta = await withTransaction((db) => {
      const idx = db.tasks.findIndex((t) => t.id === taskId);
      if (idx === -1) throw new AppError(404, 'NOT_FOUND', 'Task not found');
      const found = db.tasks[idx];
      if (!isOrgMember(db, userId, found.organizationId)) {
        throw new AppError(404, 'NOT_FOUND', 'Task not found');
      }
      db.tasks.splice(idx, 1);
      db.comments = db.comments.filter((c) => c.taskId !== taskId);
      db.activities = db.activities.filter((a) => a.taskId !== taskId);
      return { id: found.id, projectId: found.projectId, organizationId: found.organizationId };
    });

    emitProjectEvent(deletedMeta.organizationId, deletedMeta.projectId, 'task:deleted', {
      id: deletedMeta.id,
      projectId: deletedMeta.projectId,
    });

    res.status(204).send();
  })
);

router.post(
  '/tasks/:taskId/comments',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const userId = req.user!.id;
    const input = createCommentSchema.parse(req.body);

    const { comment, activity, organizationId, projectId } = await withTransaction((db) => {
      const task = db.tasks.find((t) => t.id === taskId);
      if (!task || !isOrgMember(db, userId, task.organizationId)) {
        throw new AppError(404, 'NOT_FOUND', 'Task not found');
      }
      const now = new Date().toISOString();
      const created = {
        id: crypto.randomUUID(),
        taskId,
        organizationId: task.organizationId,
        authorId: userId,
        body: input.body,
        createdAt: now,
        updatedAt: now,
      };
      db.comments.push(created);
      const author = db.users.find((u) => u.id === userId);
      const act = recordActivity(db, task, userId, 'comment.created', {});
      return {
        comment: { ...created, author: author ? sanitizeUser(author) : null },
        activity: act,
        organizationId: task.organizationId,
        projectId: task.projectId,
      };
    });

    emitProjectEvent(organizationId, projectId, 'comment:created', comment);
    emitProjectEvent(organizationId, projectId, 'activity:created', activity);

    sendSuccess(res, comment, 201, 'Comment posted');
  })
);

router.get(
  '/tasks/:taskId/activity',
  asyncHandler(async (req, res) => {
    const { taskId } = req.params;
    const userId = req.user!.id;

    const items = await readDb((db) => {
      const task = db.tasks.find((t) => t.id === taskId);
      if (!task || !isOrgMember(db, userId, task.organizationId)) return null;
      return db.activities
        .filter((a) => a.taskId === taskId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((a) => {
          const actor = db.users.find((u) => u.id === a.actorId);
          return { ...a, actor: actor ? sanitizeUser(actor) : null };
        });
    });

    if (!items) throw new AppError(404, 'NOT_FOUND', 'Task not found');
    sendSuccess(res, items);
  })
);

export default router;
