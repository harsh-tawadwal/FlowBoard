export enum OrganizationRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
}

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  IN_REVIEW = 'IN_REVIEW',
  DONE = 'DONE',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatarColor: string;
  title: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipRecord {
  id: string;
  userId: string;
  organizationId: string;
  role: OrganizationRole;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  description: string;
  nextIssueNumber: number;
  createdAt: string;
  updatedAt: string;
}

export interface LabelRecord {
  id: string;
  organizationId: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface TaskRecord {
  id: string;
  organizationId: string;
  projectId: string;
  issueNumber: number;
  issueKey: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  version: number;
  dueDate: string | null;
  creatorId: string;
  assigneeId: string | null;
  labelIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CommentRecord {
  id: string;
  taskId: string;
  organizationId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityRecord {
  id: string;
  taskId: string;
  organizationId: string;
  projectId: string;
  actorId: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
}

export interface DatabaseSchema {
  users: UserRecord[];
  organizations: OrganizationRecord[];
  memberships: MembershipRecord[];
  projects: ProjectRecord[];
  labels: LabelRecord[];
  tasks: TaskRecord[];
  comments: CommentRecord[];
  activities: ActivityRecord[];
  refreshTokens: RefreshTokenRecord[];
}
