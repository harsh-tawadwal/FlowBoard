import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '../../lib/api';
import { useUiStore } from '../../stores/uiStore';
import {
  TaskPriority,
  TaskStatus,
  type Label,
  type Member,
  type Project,
  type Task,
} from '../../types';
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from '../../lib/format';

export function CreateTaskModal({
  open,
  onClose,
  projects,
  defaultProjectId,
  defaultStatus = TaskStatus.TODO,
  members,
  labels,
  orgId,
}: {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  defaultProjectId: string | null;
  defaultStatus?: TaskStatus;
  members: Member[];
  labels: Label[];
  orgId: string;
}) {
  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  useEffect(() => {
    if (open) {
      setProjectId(defaultProjectId || projects[0]?.id || '');
      setStatus(defaultStatus);
      setError(null);
    }
  }, [open, defaultProjectId, defaultStatus, projects]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!projectId) throw new Error('Select a project first');
      return apiRequest<Task>(`/api/v1/projects/${projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          status,
          priority,
          assigneeId: assigneeId || null,
          dueDate: dueDate ? new Date(`${dueDate}T17:00:00Z`).toISOString() : null,
          labelIds: selectedLabels,
        }),
      });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', created.projectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
      queryClient.invalidateQueries({ queryKey: ['projects', orgId] });
      pushToast(`Created ${created.issueKey}`, 'success');
      setTitle('');
      setDescription('');
      setPriority(TaskPriority.MEDIUM);
      setAssigneeId('');
      setDueDate('');
      setSelectedLabels([]);
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Unable to create task');
    },
  });

  if (!open) return null;

  const toggleLabel = (id: string) => {
    setSelectedLabels((prev) =>
      prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 dark:bg-black/60 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-task-title"
        className="w-full max-w-lg bg-white dark:bg-[#131720] border border-[#E6E8EC] dark:border-[#242A37] rounded-xl p-6 animate-fb-fade"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="create-task-title" className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            New task
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <input
              autoFocus
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              className="w-full h-10 px-3 text-[15px] font-medium rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7]"
            />
          </div>

          <div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, acceptance criteria, or links..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.key} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
              >
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
              >
                {Object.values(TaskPriority).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                Assignee
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.user.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                Due date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
              />
            </div>
          </div>

          {labels.length > 0 && (
            <div>
              <label className="block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                Labels
              </label>
              <div className="flex flex-wrap gap-1.5">
                {labels.map((label) => {
                  const active = selectedLabels.includes(label.id);
                  return (
                    <button
                      key={label.id}
                      type="button"
                      onClick={() => toggleLabel(label.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors ${
                        active
                          ? 'border-[#3142C7] bg-[#EEF0FC] dark:bg-[#3142C7]/20 text-[#3142C7] dark:text-[#A5B4FC]'
                          : 'border-[#E2E5EB] dark:border-[#262C39] text-[#525C6B] dark:text-[#94A3B8] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: label.color }}
                      />
                      <span>{label.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0F2F5] dark:border-[#1E232F]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-lg text-[#475569] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B202C] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending || !projectId}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#3142C7] hover:bg-[#2837AD] text-white disabled:opacity-60 transition-colors"
            >
              {mutation.isPending ? 'Creating...' : 'Create task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
