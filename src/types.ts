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

export interface User {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  title: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  role: OrganizationRole;
  memberCount?: number;
  projectCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Member {
  membershipId: string;
  userId: string;
  role: OrganizationRole;
  joinedAt: string;
  user: User;
}

export interface Project {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  description: string;
  nextIssueNumber: number;
  taskCount?: number;
  doneCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Label {
  id: string;
  organizationId: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Comment {
  id: string;
  taskId: string;
  organizationId: string;
  authorId: string;
  body: string;
  author: User | null;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  taskId: string;
  organizationId: string;
  projectId: string;
  actorId: string;
  action: string;
  metadata: Record<string, unknown>;
  actor: User | null;
  createdAt: string;
}

export interface Task {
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
  assignee: User | null;
  creator: User | null;
  labels: Label[];
  commentCount: number;
  comments?: Comment[];
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totals: {
    total: number;
    todo: number;
    inProgress: number;
    inReview: number;
    done: number;
    overdue: number;
    completionRate: number;
    projects: number;
    members: number;
  };
  byStatus: Record<TaskStatus, number>;
  byPriority: Record<TaskPriority, number>;
  projects: Array<{
    id: string;
    name: string;
    key: string;
    description: string;
    total: number;
    done: number;
    inProgress: number;
    inReview: number;
    completionRate: number;
  }>;
  recentActivity: Activity[];
}

export type AppView = 'overview' | 'board' | 'issues' | 'team' | 'roadmap';
