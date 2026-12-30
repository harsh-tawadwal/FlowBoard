import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  SignalHigh,
  SignalLow,
  SignalMedium,
  X,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { TaskPriority, TaskStatus, type User } from '../../types';
import { getInitials } from '../../lib/format';
import { useUiStore } from '../../stores/uiStore';

export function Avatar({
  user,
  size = 'sm',
}: {
  user: Pick<User, 'name' | 'avatarColor'> | null | undefined;
  size?: 'xs' | 'sm' | 'md';
}) {
  const dim = size === 'xs' ? 'w-5 h-5 text-[10px]' : size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs';
  if (!user) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center rounded-full border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 shrink-0`}
        title="Unassigned"
      >
        —
      </span>
    );
  }
  return (
    <span
      className={`${dim} inline-flex items-center justify-center rounded-full font-medium text-white shrink-0 select-none`}
      style={{ backgroundColor: user.avatarColor || '#3142C7' }}
      title={user.name}
    >
      {getInitials(user.name)}
    </span>
  );
}

export function StatusIcon({ status, className = 'w-3.5 h-3.5' }: { status: TaskStatus; className?: string }) {
  switch (status) {
    case TaskStatus.DONE:
      return <CheckCircle2 className={`${className} text-emerald-600 dark:text-emerald-400 shrink-0`} />;
    case TaskStatus.IN_REVIEW:
      return <Eye className={`${className} text-amber-600 dark:text-amber-400 shrink-0`} />;
    case TaskStatus.IN_PROGRESS:
      return <Clock className={`${className} text-blue-600 dark:text-blue-400 shrink-0`} />;
    default:
      return <Circle className={`${className} text-slate-400 dark:text-slate-500 shrink-0`} />;
  }
}

export function PriorityIcon({ priority, className = 'w-3.5 h-3.5' }: { priority: TaskPriority; className?: string }) {
  switch (priority) {
    case TaskPriority.URGENT:
      return <AlertCircle className={`${className} text-red-600 dark:text-red-400 shrink-0`} />;
    case TaskPriority.HIGH:
      return <SignalHigh className={`${className} text-orange-600 dark:text-orange-400 shrink-0`} />;
    case TaskPriority.MEDIUM:
      return <SignalMedium className={`${className} text-amber-600 dark:text-amber-400 shrink-0`} />;
    default:
      return <SignalLow className={`${className} text-slate-400 dark:text-slate-500 shrink-0`} />;
  }
}

export function ToastViewport() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : t.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          ) : t.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#3142C7] dark:text-[#8191FF] shrink-0" />
          );
        return (
          <div
            key={t.id}
            role="status"
            className="animate-fb-fade pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#161A22] border border-[#E6E8EC] dark:border-[#262C38] shadow-sm text-sm text-[#0F172A] dark:text-[#F1F5F9]"
          >
            {icon}
            <span className="flex-1 text-[13px] leading-snug">{t.message}</span>
            <button
              onClick={() => dismiss(t.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function BrandMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="5" height="16" rx="1.5" fill="currentColor" />
      <rect x="9.5" y="4" width="5" height="10.5" rx="1.5" fill="currentColor" fillOpacity="0.6" />
      <rect x="16" y="4" width="5" height="6.5" rx="1.5" fill="currentColor" fillOpacity="0.32" />
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-[#E2E5EB] dark:border-[#242935] rounded-xl bg-white/50 dark:bg-[#11141B]/50">
      <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{title}</h3>
      <p className="mt-1.5 text-[13px] text-[#5B6472] dark:text-[#94A3B8] max-w-sm leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
