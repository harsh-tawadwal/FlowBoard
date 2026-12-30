import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '../../lib/api';
import { useUiStore } from '../../stores/uiStore';
import type { Project } from '../../types';

export function CreateProjectModal({
  orgId,
  open,
  onClose,
}: {
  orgId: string;
  open: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const setSelectedProjectId = useUiStore((s) => s.setSelectedProjectId);
  const setActiveView = useUiStore((s) => s.setActiveView);
  const pushToast = useUiStore((s) => s.pushToast);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const mutation = useMutation({
    mutationFn: () =>
      apiRequest<Project>(`/api/v1/organizations/${orgId}/projects`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          key: key.trim() ? key.trim().toUpperCase() : undefined,
          description: description.trim(),
        }),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['projects', orgId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', orgId] });
      setSelectedProjectId(created.id);
      setActiveView('board');
      pushToast(`Created project ${created.key}`, 'success');
      setName('');
      setKey('');
      setDescription('');
      setError(null);
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Could not create project');
    },
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 dark:bg-black/60 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-project-title"
        className="w-full max-w-md bg-white dark:bg-[#131720] border border-[#E6E8EC] dark:border-[#242A37] rounded-xl p-6 animate-fb-fade"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="create-project-title" className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            New project
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-md transition-colors"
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
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
                Project name
              </label>
              <input
                autoFocus
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mobile App"
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
                Key
              </label>
              <input
                type="text"
                maxLength={6}
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="MOB"
                className="w-full h-9 px-3 text-sm font-mono uppercase rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
              Description <span className="text-[#94A3B8] font-normal">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short scope or goal for this project..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7] resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-lg text-[#475569] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B202C] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#3142C7] hover:bg-[#2837AD] text-white disabled:opacity-60 transition-colors"
            >
              {mutation.isPending ? 'Creating...' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
