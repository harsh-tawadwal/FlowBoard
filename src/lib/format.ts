import { OrganizationRole, TaskPriority, TaskStatus, type Activity } from '../types';

export const STATUS_META: Record<
  TaskStatus,
  { label: string; short: string; dotColor: string; textClass: string }
> = {
  [TaskStatus.TODO]: {
    label: 'Todo',
    short: 'Todo',
    dotColor: '#64748B',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
  [TaskStatus.IN_PROGRESS]: {
    label: 'In Progress',
    short: 'In Progress',
    dotColor: '#2563EB',
    textClass: 'text-blue-700 dark:text-blue-400',
  },
  [TaskStatus.IN_REVIEW]: {
    label: 'In Review',
    short: 'In Review',
    dotColor: '#B45309',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  [TaskStatus.DONE]: {
    label: 'Done',
    short: 'Done',
    dotColor: '#15803D',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
};

export const STATUS_ORDER: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
  TaskStatus.DONE,
];

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; color: string; textClass: string; rank: number }
> = {
  [TaskPriority.URGENT]: {
    label: 'Urgent',
    color: '#B91C1C',
    textClass: 'text-red-700 dark:text-red-400',
    rank: 4,
  },
  [TaskPriority.HIGH]: {
    label: 'High',
    color: '#C2410C',
    textClass: 'text-orange-700 dark:text-orange-400',
    rank: 3,
  },
  [TaskPriority.MEDIUM]: {
    label: 'Medium',
    color: '#B45309',
    textClass: 'text-amber-700 dark:text-amber-400',
    rank: 2,
  },
  [TaskPriority.LOW]: {
    label: 'Low',
    color: '#64748B',
    textClass: 'text-slate-500 dark:text-slate-400',
    rank: 1,
  },
};

export const ROLE_LABEL: Record<OrganizationRole, string> = {
  [OrganizationRole.OWNER]: 'Owner',
  [OrganizationRole.ADMIN]: 'Admin',
  [OrganizationRole.MEMBER]: 'Member',
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDueDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function isOverdue(iso: string | null, status: TaskStatus): boolean {
  if (!iso || status === TaskStatus.DONE) return false;
  return new Date(iso).getTime() < Date.now();
}

export function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function describeActivity(activity: Activity): string {
  const meta = activity.metadata || {};
  const from = typeof meta.from === 'string' ? meta.from : '';
  const to = typeof meta.to === 'string' ? meta.to : '';
  switch (activity.action) {
    case 'task.created':
      return 'created this task';
    case 'task.moved': {
      const fromLabel = STATUS_META[from as TaskStatus]?.label || from;
      const toLabel = STATUS_META[to as TaskStatus]?.label || to;
      return `moved from ${fromLabel} to ${toLabel}`;
    }
    case 'task.priority_changed': {
      const fromLabel = PRIORITY_META[from as TaskPriority]?.label || from;
      const toLabel = PRIORITY_META[to as TaskPriority]?.label || to;
      return `changed priority from ${fromLabel} to ${toLabel}`;
    }
    case 'task.assigned':
      return `assigned to ${String(meta.assigneeName || 'Unassigned')}`;
    case 'comment.created':
      return 'added a comment';
    default:
      return 'updated this task';
  }
}
