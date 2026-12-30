import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Clock,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import {
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
  describeActivity,
  formatRelativeTime,
  toDateInputValue,
} from '../../lib/format';
import { useUiStore } from '../../stores/uiStore';
import {
  TaskPriority,
  TaskStatus,
  type Activity,
  type Comment,
  type Label,
  type Member,
  type Task,
} from '../../types';
import { Avatar } from '../ui/Primitives';

export function TaskDrawer({
  taskId,
  orgId,
  members,
  labels,
  onClose,
}: {
  taskId: string | null;
  orgId: string;
  members: Member[];
  labels: Label[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'comments' | 'activity'>('comments');

  useEffect(() => {
    if (!taskId) return;
    setConfirmDelete(false);
    setConflictMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [taskId, onClose]);

  const { data: task, isLoading, refetch } = useQuery({
    queryKey: ['task-detail', taskId],
    enabled: Boolean(taskId),
    queryFn: () => apiRequest<Task>(`/api/v1/tasks/${taskId}`),
  });

  const { data: activities = [] } = useQuery({
    queryKey: ['task-activity', taskId],
    enabled: Boolean(taskId),
    queryFn: () => apiRequest<Activity[]>(`/api/v1/tasks/${taskId}/activity`),
  });

  useEffect(() => {
    if (task) {
      setTitleDraft(task.title);
      setDescDraft(task.description);
    }
  }, [task?.id, task?.version]);

  const updateMutation = useMutation({
    mutationFn: (patch: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assigneeId?: string | null;
      dueDate?: string | null;
      labelIds?: string[];
    }) =>
      apiRequest<Task>(`/api/v1/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, expectedVersion: task!.version }),
      }),
    onSuccess: (updated) => {
      setConflictMsg(null);
      queryClient.setQueryData<Task>(['task-detail', taskId], (prev) =>
        prev ? { ...updated, comments: prev.comments } : updated
      );
      queryClient.invalidateQueries({ queryKey: ['tasks', updated.projectId] });
      queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        setConflictMsg(err.message);
      } else {
        pushToast(err instanceof ApiError ? err.message : 'Unable to update task', 'error');
      }
    },
  });

  const commentMutation = useMutation({
    mutationFn: () =>
      apiRequest<Comment>(`/api/v1/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentBody.trim() }),
      }),
    onSuccess: () => {
      setCommentBody('');
      queryClient.invalidateQueries({ queryKey: ['task-detail', taskId] });
      queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Unable to post comment', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiRequest<void>(`/api/v1/tasks/${taskId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
      queryClient.invalidateQueries({ queryKey: ['projects', orgId] });
      pushToast('Task deleted', 'info');
      onClose();
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Unable to delete task', 'error');
    },
  });

  if (!taskId) return null;

  const toggleLabel = (labelId: string) => {
    if (!task) return;
    const exists = task.labelIds.includes(labelId);
    const next = exists
      ? task.labelIds.filter((id) => id !== labelId)
      : [...task.labelIds, labelId];
    updateMutation.mutate({ labelIds: next });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/25 dark:bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Task details"
        className="relative z-10 w-full max-w-[540px] h-full bg-white dark:bg-[#11151E] border-l border-[#E6E8EC] dark:border-[#222836] flex flex-col animate-fb-drawer"
      >
        {/* Top bar */}
        <div className="h-14 shrink-0 px-5 border-b border-[#ECEEF2] dark:border-[#1E2430] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-xs font-medium text-[#5B6472] dark:text-[#94A3B8]">
              {task?.issueKey || '...'}
            </span>
            {task && (
              <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                v{task.version}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {task && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-red-600 dark:text-red-400">Delete?</span>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate()}
                    disabled={deleteMutation.isPending}
                    className="px-2 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded text-[#64748B] hover:bg-[#F3F4F6] dark:hover:bg-[#1C222E]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="p-1.5 rounded-md text-[#7C8798] hover:text-red-600 dark:hover:text-red-400 hover:bg-[#F3F4F6] dark:hover:bg-[#1C222E] transition-colors"
                  title="Delete task"
                  aria-label="Delete task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#7C8798] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1C222E] transition-colors"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Conflict banner */}
        {conflictMsg && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">Version conflict (HTTP 409)</p>
              <p className="mt-0.5 opacity-90">{conflictMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setConflictMsg(null);
                refetch();
              }}
              className="inline-flex items-center gap-1 font-medium underline whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh
            </button>
          </div>
        )}

        {/* Scrollable body */}
        {isLoading || !task ? (
          <div className="p-6 space-y-4">
            <div className="h-7 w-3/4 bg-[#F1F2F4] dark:bg-[#1A1F2B] rounded animate-pulse" />
            <div className="h-20 w-full bg-[#F1F2F4] dark:bg-[#1A1F2B] rounded animate-pulse" />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
            {/* Title & description */}
            <div className="space-y-3">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  const trimmed = titleDraft.trim();
                  if (trimmed && trimmed !== task.title) {
                    updateMutation.mutate({ title: trimmed });
                  }
                }}
                className="w-full font-display text-xl font-semibold text-[#0F172A] dark:text-[#F1F5F9] bg-transparent border-0 focus:outline-none focus:ring-0 px-0"
                aria-label="Task title"
              />
              <textarea
                rows={4}
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                onBlur={() => {
                  if (descDraft !== task.description) {
                    updateMutation.mutate({ description: descDraft });
                  }
                }}
                placeholder="Add description or technical notes..."
                className="w-full text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1] placeholder:text-[#94A3B8] bg-[#FAFAFA] dark:bg-[#0D1016] border border-[#E6E8EC] dark:border-[#202633] rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#3142C7] resize-none"
              />
            </div>

            {/* Structured metadata grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-3.5 py-4 border-y border-[#ECEEF2] dark:border-[#1E2430] text-xs">
              <div>
                <label className="block text-[#7C8798] dark:text-[#788496] mb-1">Status</label>
                <select
                  value={task.status}
                  onChange={(e) => updateMutation.mutate({ status: e.target.value as TaskStatus })}
                  className="w-full h-8 px-2 rounded-md border border-[#E2E5EB] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_META[s].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#7C8798] dark:text-[#788496] mb-1">Priority</label>
                <select
                  value={task.priority}
                  onChange={(e) => updateMutation.mutate({ priority: e.target.value as TaskPriority })}
                  className="w-full h-8 px-2 rounded-md border border-[#E2E5EB] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
                >
                  {Object.values(TaskPriority).map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_META[p].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#7C8798] dark:text-[#788496] mb-1">Assignee</label>
                <select
                  value={task.assigneeId || ''}
                  onChange={(e) =>
                    updateMutation.mutate({ assigneeId: e.target.value || null })
                  }
                  className="w-full h-8 px-2 rounded-md border border-[#E2E5EB] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#7C8798] dark:text-[#788496] mb-1">Due date</label>
                <input
                  type="date"
                  value={toDateInputValue(task.dueDate)}
                  onChange={(e) =>
                    updateMutation.mutate({
                      dueDate: e.target.value ? new Date(`${e.target.value}T17:00:00Z`).toISOString() : null,
                    })
                  }
                  className="w-full h-8 px-2 font-mono rounded-md border border-[#E2E5EB] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
                />
              </div>

              {labels.length > 0 && (
                <div className="col-span-2 pt-1">
                  <span className="block text-[#7C8798] dark:text-[#788496] mb-1.5">Labels</span>
                  <div className="flex flex-wrap gap-1.5">
                    {labels.map((label) => {
                      const active = task.labelIds.includes(label.id);
                      return (
                        <button
                          key={label.id}
                          type="button"
                          onClick={() => toggleLabel(label.id)}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11.5px] transition-colors ${
                            active
                              ? 'border-[#3142C7] bg-[#EEF0FC] dark:bg-[#3142C7]/20 text-[#3142C7] dark:text-[#A5B4FC]'
                              : 'border-[#E6E8EC] dark:border-[#242A37] text-[#525C6B] dark:text-[#94A3B8] hover:border-[#CBD5E1]'
                          }`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: label.color }}
                          />
                          <span>{label.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Comments / Activity tabs */}
            <div>
              <div className="flex items-center gap-5 border-b border-[#ECEEF2] dark:border-[#1E2430] mb-4">
                <button
                  type="button"
                  onClick={() => setTab('comments')}
                  className={`pb-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                    tab === 'comments'
                      ? 'border-[#3142C7] dark:border-[#6B7CFF] text-[#0F172A] dark:text-[#F1F5F9]'
                      : 'border-transparent text-[#6B7280] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Comments <span className="font-mono text-[#94A3B8] ml-1 tabular-nums">{task.comments?.length ?? 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('activity')}
                  className={`pb-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                    tab === 'activity'
                      ? 'border-[#3142C7] dark:border-[#6B7CFF] text-[#0F172A] dark:text-[#F1F5F9]'
                      : 'border-transparent text-[#6B7280] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Activity <span className="font-mono text-[#94A3B8] ml-1 tabular-nums">{activities.length}</span>
                </button>
              </div>

              {tab === 'comments' ? (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentBody.trim()) return;
                      commentMutation.mutate();
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Write a comment..."
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3142C7]"
                    />
                    <button
                      type="submit"
                      disabled={commentMutation.isPending || !commentBody.trim()}
                      className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#3142C7] hover:bg-[#2837AD] disabled:opacity-50 text-white text-xs font-medium transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Post</span>
                    </button>
                  </form>

                  <div className="space-y-3">
                    {(task.comments || []).length === 0 ? (
                      <p className="text-xs text-[#7C8798] py-4 text-center">
                        No comments yet. Start the discussion above.
                      </p>
                    ) : (
                      (task.comments || []).map((c) => (
                        <div key={c.id} className="flex gap-2.5 text-xs">
                          <Avatar user={c.author} size="sm" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                {c.author?.name || 'Member'}
                              </span>
                              <span className="text-[#94A3B8] font-mono text-[11px]">
                                {formatRelativeTime(c.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] whitespace-pre-wrap">
                              {c.body}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {activities.length === 0 ? (
                    <p className="text-xs text-[#7C8798] py-4 text-center">No activity logged yet.</p>
                  ) : (
                    activities.map((a) => (
                      <div key={a.id} className="flex items-start gap-2.5 text-xs">
                        <Clock className="w-3.5 h-3.5 text-[#94A3B8] mt-0.5 shrink-0" />
                        <div className="flex-1 min-w-0 leading-relaxed">
                          <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                            {a.actor?.name || 'Member'}
                          </span>{' '}
                          <span className="text-[#525C6B] dark:text-[#94A3B8]">
                            {describeActivity(a)}
                          </span>
                          <span className="text-[#94A3B8] font-mono text-[11px] ml-2">
                            {formatRelativeTime(a.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
