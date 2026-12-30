import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import {
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
  formatDueDate,
  formatRelativeTime,
  isOverdue,
} from '../../lib/format';
import { useUiStore } from '../../stores/uiStore';
import {
  TaskPriority,
  TaskStatus,
  type Member,
  type Project,
  type Task,
} from '../../types';
import { Avatar, EmptyState, PriorityIcon, StatusIcon } from '../ui/Primitives';

interface TasksPage {
  items: Task[];
  total: number;
  nextCursor: string | null;
}

export function IssuesListView({
  orgId,
  project,
  members,
}: {
  orgId: string;
  project: Project | null;
  members: Member[];
}) {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [sort, setSort] = useState('updated');
  const [limit, setLimit] = useState(12);

  const queryClient = useQueryClient();
  const setActiveTaskId = useUiStore((s) => s.setActiveTaskId);
  const pushToast = useUiStore((s) => s.pushToast);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 200);
    return () => window.clearTimeout(t);
  }, [search]);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', project?.id, 'list', debounced, statusFilter, priorityFilter, assigneeFilter, sort, limit],
    enabled: Boolean(project?.id),
    queryFn: () => {
      const params = new URLSearchParams();
      if (debounced) params.set('search', debounced);
      if (statusFilter) params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (assigneeFilter) params.set('assigneeId', assigneeFilter);
      params.set('sort', sort);
      params.set('limit', String(limit));
      return apiRequest<TasksPage>(`/api/v1/projects/${project!.id}/tasks?${params.toString()}`);
    },
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { task: Task; status: TaskStatus }) =>
      apiRequest<Task>(`/api/v1/tasks/${vars.task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: vars.status, expectedVersion: vars.task.version }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', project?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError && err.status === 409
          ? 'Task changed elsewhere. Refreshed list.'
          : err instanceof ApiError
          ? err.message
          : 'Update failed',
        err instanceof ApiError && err.status === 409 ? 'warning' : 'error'
      );
      queryClient.invalidateQueries({ queryKey: ['tasks', project?.id] });
    },
  });

  if (!project) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-10">
        <EmptyState
          title="No project selected"
          description="Select a project from the sidebar to view and filter its issues."
        />
      </div>
    );
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[#8B95A5] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter issues..."
            className="w-full h-8 pl-8 pr-7 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3142C7]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8]"
              aria-label="Clear filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1]"
        >
          <option value="">All statuses</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1]"
        >
          <option value="">All priorities</option>
          {Object.values(TaskPriority).map((p) => (
            <option key={p} value={p}>
              {PRIORITY_META[p].label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assignee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1]"
        >
          <option value="">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.user.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort issues"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#232936] bg-white dark:bg-[#11151E] text-[#334155] dark:text-[#CBD5E1]"
        >
          <option value="updated">Updated</option>
          <option value="priority">Priority</option>
          <option value="dueDate">Due date</option>
          <option value="newest">Newest</option>
        </select>

        <span className="ml-auto font-mono text-[11.5px] text-[#7C8798] tabular-nums">
          {items.length} of {total}
        </span>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ECEEF2] dark:border-[#1E2430] text-[11px] font-medium text-[#7C8798] dark:text-[#788496]">
                <th className="py-2.5 px-4 w-24">Key</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3 w-36">Status</th>
                <th className="py-2.5 px-3 w-28">Priority</th>
                <th className="py-2.5 px-3 w-36">Assignee</th>
                <th className="py-2.5 px-3 w-24">Due</th>
                <th className="py-2.5 px-4 w-24 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F6] dark:divide-[#1B202B] text-[13px]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="h-11">
                    <td colSpan={7} className="px-4">
                      <div className="h-4 bg-[#F1F2F4] dark:bg-[#191E28] rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#7C8798]">
                    No issues match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((task) => {
                  const due = formatDueDate(task.dueDate);
                  const overdue = isOverdue(task.dueDate, task.status);
                  return (
                    <tr
                      key={task.id}
                      onClick={() => setActiveTaskId(task.id)}
                      className="h-11 hover:bg-[#F8F9FB] dark:hover:bg-[#161B25] cursor-pointer transition-colors"
                    >
                      <td className="px-4 font-mono text-[11.5px] text-[#7C8798] tabular-nums whitespace-nowrap">
                        {task.issueKey}
                      </td>
                      <td className="px-3 font-medium text-[#0F172A] dark:text-[#F1F5F9] max-w-[360px] truncate">
                        {task.title}
                      </td>
                      <td
                        className="px-3 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <StatusIcon status={task.status} className="w-3.5 h-3.5" />
                          <select
                            aria-label={`Change status for ${task.issueKey}`}
                            value={task.status}
                            onChange={(e) =>
                              statusMutation.mutate({
                                task,
                                status: e.target.value as TaskStatus,
                              })
                            }
                            className="bg-transparent text-xs text-[#334155] dark:text-[#CBD5E1] focus:outline-none cursor-pointer"
                          >
                            {STATUS_ORDER.map((s) => (
                              <option key={s} value={s} className="bg-white dark:bg-[#12161E]">
                                {STATUS_META[s].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
                          <PriorityIcon priority={task.priority} />
                          <span>{PRIORITY_META[task.priority].label}</span>
                        </span>
                      </td>
                      <td className="px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
                          <Avatar user={task.assignee} size="xs" />
                          <span className="truncate max-w-[96px]">
                            {task.assignee?.name || 'Unassigned'}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`px-3 font-mono text-[11.5px] tabular-nums whitespace-nowrap ${
                          overdue ? 'text-red-600 dark:text-red-400' : 'text-[#7C8798]'
                        }`}
                      >
                        {due || '—'}
                      </td>
                      <td className="px-4 text-right font-mono text-[11.5px] text-[#8B95A5] tabular-nums whitespace-nowrap">
                        {formatRelativeTime(task.updatedAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {data?.nextCursor && (
          <div className="px-4 py-3 border-t border-[#ECEEF2] dark:border-[#1E2430] flex justify-center">
            <button
              type="button"
              onClick={() => setLimit((l) => l + 12)}
              className="text-xs font-medium text-[#3142C7] dark:text-[#8191FF] hover:underline"
            >
              Load more issues ({total - items.length} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
