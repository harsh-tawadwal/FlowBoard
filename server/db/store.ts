import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  OrganizationRole,
  TaskPriority,
  TaskStatus,
  type DatabaseSchema,
  type TaskRecord,
  type ActivityRecord,
  type CommentRecord,
} from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'flowboard-db.json');

function daysFromNow(offset: number): string {
  const d = new Date();
  d.setHours(17, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
}

function hoursAgo(offset: number): string {
  return new Date(Date.now() - offset * 3600 * 1000).toISOString();
}

function unreachablePasswordHash(): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = crypto.randomBytes(64).toString('hex');
  return `${salt}:${key}`;
}

export function createSeedDatabase(): DatabaseSchema {
  const now = new Date().toISOString();

  const uAlex = '11111111-1111-4111-8111-111111111101';
  const uMaya = '11111111-1111-4111-8111-111111111102';
  const uDaniel = '11111111-1111-4111-8111-111111111103';
  const uPriya = '11111111-1111-4111-8111-111111111104';

  const orgId = '22222222-2222-4222-8222-222222222201';
  const pCore = '33333333-3333-4333-8333-333333333301';
  const pWeb = '33333333-3333-4333-8333-333333333302';
  const pGrowth = '33333333-3333-4333-8333-333333333303';

  const lBackend = '44444444-4444-4444-8444-444444444401';
  const lFrontend = '44444444-4444-4444-8444-444444444402';
  const lDesign = '44444444-4444-4444-8444-444444444403';
  const lBug = '44444444-4444-4444-8444-444444444404';
  const lPerf = '44444444-4444-4444-8444-444444444405';

  const tasks: TaskRecord[] = [
    // CORE API Project
    {
      id: '55555555-5555-4555-8555-555555555501',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 1,
      issueKey: 'CORE-1',
      title: 'Implement JWT refresh token rotation',
      description: 'Store hashed refresh tokens with HttpOnly cookies and revoke stale tokens on rotation. Add CSRF origin check for cookie-authenticated endpoints.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      position: 1000,
      version: 2,
      dueDate: daysFromNow(-4),
      creatorId: uAlex,
      assigneeId: uAlex,
      labelIds: [lBackend],
      createdAt: hoursAgo(96),
      updatedAt: hoursAgo(20),
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 2,
      issueKey: 'CORE-2',
      title: 'Enforce optimistic concurrency on task moves',
      description: 'Require expectedVersion on PATCH /tasks/:id/move. Return HTTP 409 Conflict with current server record when two members reorder the same issue concurrently.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.URGENT,
      position: 1000,
      version: 3,
      dueDate: daysFromNow(1),
      creatorId: uAlex,
      assigneeId: uDaniel,
      labelIds: [lBackend, lPerf],
      createdAt: hoursAgo(72),
      updatedAt: hoursAgo(3),
    },
    {
      id: '55555555-5555-4555-8555-555555555503',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 3,
      issueKey: 'CORE-3',
      title: 'Add cursor pagination to activity endpoints',
      description: 'Switch task activity and issue list queries to deterministic cursor-based pagination indexed on (projectId, status, position) to keep p95 latency flat.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(2),
      creatorId: uMaya,
      assigneeId: uAlex,
      labelIds: [lBackend, lPerf],
      createdAt: hoursAgo(50),
      updatedAt: hoursAgo(5),
    },
    {
      id: '55555555-5555-4555-8555-555555555504',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 4,
      issueKey: 'CORE-4',
      title: 'Write tenant isolation integration tests',
      description: 'Verify cross-organization requests return 403/404 across projects, tasks, comments, and Socket.IO room subscriptions.',
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(4),
      creatorId: uDaniel,
      assigneeId: uDaniel,
      labelIds: [lBackend],
      createdAt: hoursAgo(40),
      updatedAt: hoursAgo(40),
    },
    {
      id: '55555555-5555-4555-8555-555555555505',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 5,
      issueKey: 'CORE-5',
      title: 'Configure rate limiting for auth routes',
      description: 'Apply express-rate-limit sliding windows on login and registration endpoints and standardize 429 error envelopes.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      position: 2000,
      version: 1,
      dueDate: daysFromNow(6),
      creatorId: uAlex,
      assigneeId: null,
      labelIds: [lBackend],
      createdAt: hoursAgo(30),
      updatedAt: hoursAgo(30),
    },
    {
      id: '55555555-5555-4555-8555-555555555506',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 6,
      issueKey: 'CORE-6',
      title: 'Fix duplicate issue key race under load',
      description: 'Allocate issueNumber inside a serialized transaction rather than count(tasks) + 1 to eliminate unique constraint collisions.',
      status: TaskStatus.DONE,
      priority: TaskPriority.URGENT,
      position: 2000,
      version: 2,
      dueDate: daysFromNow(-2),
      creatorId: uDaniel,
      assigneeId: uAlex,
      labelIds: [lBackend, lBug],
      createdAt: hoursAgo(84),
      updatedAt: hoursAgo(28),
    },
    {
      id: '55555555-5555-4555-8555-555555555507',
      organizationId: orgId,
      projectId: pCore,
      issueNumber: 7,
      issueKey: 'CORE-7',
      title: 'Emit Socket.IO events after DB commit',
      description: 'Guarantee task:created, task:moved, and comment:created only broadcast once state persistence completes to avoid phantom events.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      position: 2000,
      version: 2,
      dueDate: daysFromNow(-1), // intentionally overdue for dashboard metric clarity
      creatorId: uAlex,
      assigneeId: uDaniel,
      labelIds: [lBackend],
      createdAt: hoursAgo(62),
      updatedAt: hoursAgo(6),
    },
    // WEB App Project
    {
      id: '55555555-5555-4555-8555-555555555508',
      organizationId: orgId,
      projectId: pWeb,
      issueNumber: 1,
      issueKey: 'WEB-1',
      title: 'Refine Kanban column drag indicators',
      description: 'Keep drop target elevation crisp with single hairline borders and compositor-only transform transitions so reordering feels effortless.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(2),
      creatorId: uMaya,
      assigneeId: uMaya,
      labelIds: [lFrontend, lDesign],
      createdAt: hoursAgo(55),
      updatedAt: hoursAgo(8),
    },
    {
      id: '55555555-5555-4555-8555-555555555509',
      organizationId: orgId,
      projectId: pWeb,
      issueNumber: 2,
      issueKey: 'WEB-2',
      title: 'Build keyboard-accessible card movement',
      description: 'Allow moving focused cards across columns via Space + Arrow keys using dnd-kit keyboard sensor and announce status transitions cleanly.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.MEDIUM,
      position: 1000,
      version: 2,
      dueDate: daysFromNow(3),
      creatorId: uMaya,
      assigneeId: uPriya,
      labelIds: [lFrontend],
      createdAt: hoursAgo(48),
      updatedAt: hoursAgo(10),
    },
    {
      id: '55555555-5555-4555-8555-555555555510',
      organizationId: orgId,
      projectId: pWeb,
      issueNumber: 3,
      issueKey: 'WEB-3',
      title: 'Sync board filters with URL search params',
      description: 'Persist search query, priority, assignee, and sort selections in the URL so teammates can share exact filtered board views.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      position: 1000,
      version: 2,
      dueDate: daysFromNow(-3),
      creatorId: uPriya,
      assigneeId: uMaya,
      labelIds: [lFrontend],
      createdAt: hoursAgo(100),
      updatedAt: hoursAgo(24),
    },
    {
      id: '55555555-5555-4555-8555-555555555511',
      organizationId: orgId,
      projectId: pWeb,
      issueNumber: 4,
      issueKey: 'WEB-4',
      title: 'Handle 409 conflict rollback gracefully',
      description: 'When a task move or edit returns 409, restore the last authoritative server snapshot and offer a one-click refresh inside the task drawer.',
      status: TaskStatus.TODO,
      priority: TaskPriority.URGENT,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(1),
      creatorId: uAlex,
      assigneeId: uMaya,
      labelIds: [lFrontend, lBug],
      createdAt: hoursAgo(32),
      updatedAt: hoursAgo(32),
    },
    {
      id: '55555555-5555-4555-8555-555555555512',
      organizationId: orgId,
      projectId: pWeb,
      issueNumber: 5,
      issueKey: 'WEB-5',
      title: 'Audit dark mode hairline contrast tokens',
      description: 'Check surface brightness delta across obsidian canvas, elevated board cards, and muted metadata to ensure WCAG AA contrast everywhere.',
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      position: 2000,
      version: 1,
      dueDate: daysFromNow(8),
      creatorId: uPriya,
      assigneeId: uPriya,
      labelIds: [lDesign],
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(20),
    },
    {
      id: '55555555-5555-4555-8555-555555555513',
      organizationId: orgId,
      projectId: pWeb,
      issueNumber: 6,
      issueKey: 'WEB-6',
      title: 'Add inline task creation inside columns',
      description: 'Support pressing Enter inside the column composer to append a task immediately with zero modal interruption.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      position: 2000,
      version: 1,
      dueDate: daysFromNow(-1),
      creatorId: uMaya,
      assigneeId: uPriya,
      labelIds: [lFrontend, lDesign],
      createdAt: hoursAgo(78),
      updatedAt: hoursAgo(14),
    },
    // Launch & Ops Project
    {
      id: '55555555-5555-4555-8555-555555555514',
      organizationId: orgId,
      projectId: pGrowth,
      issueNumber: 1,
      issueKey: 'OPS-1',
      title: 'Deploy Express API and Postgres to cloud',
      description: 'Configure production DATABASE_URL, CORS CLIENT_ORIGIN, and verify /api/v1/health responds 200 behind the reverse proxy.',
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(3),
      creatorId: uAlex,
      assigneeId: uAlex,
      labelIds: [lBackend],
      createdAt: hoursAgo(36),
      updatedAt: hoursAgo(36),
    },
    {
      id: '55555555-5555-4555-8555-555555555515',
      organizationId: orgId,
      projectId: pGrowth,
      issueNumber: 2,
      issueKey: 'OPS-2',
      title: 'Connect frontend repository to Vercel',
      description: 'Set VITE_API_URL environment variable and verify SPA rewrite routing plus WebSocket upgrade compatibility.',
      status: TaskStatus.IN_REVIEW,
      priority: TaskPriority.HIGH,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(2),
      creatorId: uAlex,
      assigneeId: uPriya,
      labelIds: [lFrontend],
      createdAt: hoursAgo(28),
      updatedAt: hoursAgo(4),
    },
    {
      id: '55555555-5555-4555-8555-555555555516',
      organizationId: orgId,
      projectId: pGrowth,
      issueNumber: 3,
      issueKey: 'OPS-3',
      title: 'Publish architecture README and screenshots',
      description: 'Document system architecture, API conventions, optimistic concurrency design, local setup, and portfolio demo walkthrough.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(5),
      creatorId: uPriya,
      assigneeId: uMaya,
      labelIds: [lDesign],
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(2),
    },
    {
      id: '55555555-5555-4555-8555-555555555517',
      organizationId: orgId,
      projectId: pGrowth,
      issueNumber: 4,
      issueKey: 'OPS-4',
      title: 'Seed clean demo dataset without secrets',
      description: 'Verify demo workspace loads realistic projects, tasks, and member roles without exposing any plaintext credentials in source control.',
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      position: 1000,
      version: 1,
      dueDate: daysFromNow(-5),
      creatorId: uAlex,
      assigneeId: uDaniel,
      labelIds: [lBackend],
      createdAt: hoursAgo(120),
      updatedAt: hoursAgo(42),
    },
  ];

  const comments: CommentRecord[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      taskId: '55555555-5555-4555-8555-555555555502',
      organizationId: orgId,
      authorId: uDaniel,
      body: 'Tested concurrent drag moves across two browser sessions. The stale request cleanly returns 409 Conflict with the authoritative version.',
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(3),
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      taskId: '55555555-5555-4555-8555-555555555502',
      organizationId: orgId,
      authorId: uAlex,
      body: 'Great catch. Let us make sure the UI displays a quiet rollback toast and re-syncs the column ordering immediately.',
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    },
    {
      id: '66666666-6666-4666-8666-666666666603',
      taskId: '55555555-5555-4555-8555-555555555508',
      organizationId: orgId,
      authorId: uMaya,
      body: 'Switched column drop zones to hairline borders and removed extra box shadows — the board feels noticeably calmer now.',
      createdAt: hoursAgo(7),
      updatedAt: hoursAgo(7),
    },
  ];

  const activities: ActivityRecord[] = [
    {
      id: '77777777-7777-4777-8777-777777777701',
      taskId: '55555555-5555-4555-8555-555555555502',
      organizationId: orgId,
      projectId: pCore,
      actorId: uDaniel,
      action: 'task.moved',
      metadata: { from: 'IN_PROGRESS', to: 'IN_REVIEW', issueKey: 'CORE-2', title: 'Enforce optimistic concurrency on task moves' },
      createdAt: hoursAgo(3),
    },
    {
      id: '77777777-7777-4777-8777-777777777702',
      taskId: '55555555-5555-4555-8555-555555555502',
      organizationId: orgId,
      projectId: pCore,
      actorId: uAlex,
      action: 'comment.created',
      metadata: { issueKey: 'CORE-2', title: 'Enforce optimistic concurrency on task moves' },
      createdAt: hoursAgo(2),
    },
    {
      id: '77777777-7777-4777-8777-777777777703',
      taskId: '55555555-5555-4555-8555-555555555515',
      organizationId: orgId,
      projectId: pGrowth,
      actorId: uPriya,
      action: 'task.moved',
      metadata: { from: 'IN_PROGRESS', to: 'IN_REVIEW', issueKey: 'OPS-2', title: 'Connect frontend repository to Vercel' },
      createdAt: hoursAgo(4),
    },
    {
      id: '77777777-7777-4777-8777-777777777704',
      taskId: '55555555-5555-4555-8555-555555555503',
      organizationId: orgId,
      projectId: pCore,
      actorId: uAlex,
      action: 'task.priority_changed',
      metadata: { from: 'MEDIUM', to: 'HIGH', issueKey: 'CORE-3', title: 'Add cursor pagination to activity endpoints' },
      createdAt: hoursAgo(5),
    },
    {
      id: '77777777-7777-4777-8777-777777777705',
      taskId: '55555555-5555-4555-8555-555555555516',
      organizationId: orgId,
      projectId: pGrowth,
      actorId: uMaya,
      action: 'task.created',
      metadata: { issueKey: 'OPS-3', title: 'Publish architecture README and screenshots' },
      createdAt: hoursAgo(18),
    },
    {
      id: '77777777-7777-4777-8777-777777777706',
      taskId: '55555555-5555-4555-8555-555555555513',
      organizationId: orgId,
      projectId: pWeb,
      actorId: uPriya,
      action: 'task.moved',
      metadata: { from: 'IN_REVIEW', to: 'DONE', issueKey: 'WEB-6', title: 'Add inline task creation inside columns' },
      createdAt: hoursAgo(14),
    },
  ];

  return {
    users: [
      {
        id: uAlex,
        name: 'Alex Rivera',
        email: 'alex@flowboard.app',
        passwordHash: unreachablePasswordHash(),
        avatarColor: '#3142C7',
        title: 'Staff Engineer',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uMaya,
        name: 'Maya Chen',
        email: 'maya@flowboard.app',
        passwordHash: unreachablePasswordHash(),
        avatarColor: '#0F766E',
        title: 'Product Designer',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uDaniel,
        name: 'Daniel Park',
        email: 'daniel@flowboard.app',
        passwordHash: unreachablePasswordHash(),
        avatarColor: '#B45309',
        title: 'Backend Engineer',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uPriya,
        name: 'Priya Nair',
        email: 'priya@flowboard.app',
        passwordHash: unreachablePasswordHash(),
        avatarColor: '#6D28D9',
        title: 'Frontend Engineer',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    organizations: [
      {
        id: orgId,
        name: 'Northstar Labs',
        slug: 'northstar-labs',
        createdAt: now,
        updatedAt: now,
      },
    ],
    memberships: [
      {
        id: '88888888-8888-4888-8888-888888888801',
        userId: uAlex,
        organizationId: orgId,
        role: OrganizationRole.OWNER,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '88888888-8888-4888-8888-888888888802',
        userId: uMaya,
        organizationId: orgId,
        role: OrganizationRole.ADMIN,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '88888888-8888-4888-8888-888888888803',
        userId: uDaniel,
        organizationId: orgId,
        role: OrganizationRole.MEMBER,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '88888888-8888-4888-8888-888888888804',
        userId: uPriya,
        organizationId: orgId,
        role: OrganizationRole.MEMBER,
        createdAt: now,
        updatedAt: now,
      },
    ],
    projects: [
      {
        id: pCore,
        organizationId: orgId,
        name: 'Core API',
        key: 'CORE',
        description: 'Express REST API, auth session flow, optimistic concurrency, and Socket.IO broadcasts.',
        nextIssueNumber: 8,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: pWeb,
        organizationId: orgId,
        name: 'Web App',
        key: 'WEB',
        description: 'Minimalist Kanban board, accessible drag-and-drop, filters, and dark mode polish.',
        nextIssueNumber: 7,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: pGrowth,
        organizationId: orgId,
        name: 'Launch Ops',
        key: 'OPS',
        description: 'Vercel & cloud database deployment checklist, documentation, and demo readiness.',
        nextIssueNumber: 5,
        createdAt: now,
        updatedAt: now,
      },
    ],
    labels: [
      { id: lBackend, organizationId: orgId, name: 'Backend', color: '#2563EB', createdAt: now },
      { id: lFrontend, organizationId: orgId, name: 'Frontend', color: '#0F766E', createdAt: now },
      { id: lDesign, organizationId: orgId, name: 'Design', color: '#6D28D9', createdAt: now },
      { id: lBug, organizationId: orgId, name: 'Bug', color: '#B91C1C', createdAt: now },
      { id: lPerf, organizationId: orgId, name: 'Performance', color: '#B45309', createdAt: now },
    ],
    tasks,
    comments,
    activities,
    refreshTokens: [],
  };
}

let cachedDb: DatabaseSchema | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureLoaded(): Promise<DatabaseSchema> {
  if (cachedDb) return cachedDb;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    cachedDb = JSON.parse(raw) as DatabaseSchema;
    return cachedDb;
  } catch {
    cachedDb = createSeedDatabase();
    await persist(cachedDb);
    return cachedDb;
  }
}

async function persist(db: DatabaseSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tempPath, DB_FILE);
}

export async function readDb<T>(fn: (db: DatabaseSchema) => T): Promise<T> {
  await writeQueue;
  const db = await ensureLoaded();
  return fn(db);
}

/**
 * Serialized atomic transaction helper (mirrors database transaction semantics
 * for safe issueNumber allocation, multi-step org creation, and optimistic concurrency).
 */
export async function withTransaction<T>(fn: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  let resolveResult!: (value: T) => void;
  let rejectResult!: (err: unknown) => void;
  const resultPromise = new Promise<T>((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });

  writeQueue = writeQueue
    .catch(() => undefined)
    .then(async () => {
      try {
        const db = await ensureLoaded();
        const snapshot = structuredClone(db);
        try {
          const out = await fn(db);
          await persist(db);
          resolveResult(out);
        } catch (err) {
          cachedDb = snapshot;
          rejectResult(err);
        }
      } catch (err) {
        rejectResult(err);
      }
    });

  return resultPromise;
}

export function getMemberRole(
  db: DatabaseSchema,
  userId: string,
  organizationId: string
): OrganizationRole | null {
  const m = db.memberships.find(
    (entry) => entry.userId === userId && entry.organizationId === organizationId
  );
  return m ? m.role : null;
}

export function isOrgMember(db: DatabaseSchema, userId: string, organizationId: string): boolean {
  return getMemberRole(db, userId, organizationId) !== null;
}
