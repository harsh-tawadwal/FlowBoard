import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
  describeActivity,
  formatRelativeTime,
} from '../../lib/format';
import { useUiStore } from '../../stores/uiStore';
import { TaskPriority, type DashboardSummary } from '../../types';
import { Avatar } from '../ui/Primitives';

export function OverviewDashboard({
  orgId,
  onOpenNewProject,
}: {
  orgId: string;
  onOpenNewProject: () => void;
}) {
  const setSelectedProjectId = useUiStore((s) => s.setSelectedProjectId);
  const setActiveView = useUiStore((s) => s.setActiveView);
  const setActiveTaskId = useUiStore((s) => s.setActiveTaskId);

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', orgId],
    queryFn: () => apiRequest<DashboardSummary>(`/api/v1/organizations/${orgId}/dashboard`),
  });

  if (isLoading || !data) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#F1F2F4] dark:bg-[#141821] animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#F1F2F4] dark:bg-[#141821] animate-pulse" />
      </div>
    );
  }

  const { totals, byStatus, byPriority, projects, recentActivity } = data;

  const kpis = [
    { label: 'Total tasks', value: totals.total, note: `${totals.projects} active projects` },
    { label: 'In progress', value: totals.inProgress, note: `${totals.inReview} in review` },
    { label: 'Completion rate', value: `${totals.completionRate}%`, note: `${totals.done} completed` },
    {
      label: 'Overdue',
      value: totals.overdue,
      note: totals.overdue > 0 ? 'Needs attention' : 'All on schedule',
      highlight: totals.overdue > 0,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-8 animate-fb-fade">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
            Workspace overview
          </h1>
          <p className="text-sm text-[#5B6472] dark:text-[#94A3B8] mt-1">
            Live task totals, project velocity, and recent activity across {totals.members} team members.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#12161E] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F7F8FA] dark:hover:bg-[#191E28] transition-colors whitespace-nowrap shrink-0"
        >
          New project
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl p-5"
          >
            <div className="text-xs text-[#6B7280] dark:text-[#8692A6]">{kpi.label}</div>
            <div
              className={`font-mono text-3xl font-medium tracking-tight mt-2 tabular-nums ${
                kpi.highlight
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-[#0F172A] dark:text-[#F1F5F9]'
              }`}
            >
              {kpi.value}
            </div>
            <div className="text-[11.5px] text-[#7C8798] mt-1">{kpi.note}</div>
          </div>
        ))}
      </div>

      {/* Distribution breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Status distribution
            </h2>
            <span className="font-mono text-[11px] text-[#7C8798] tabular-nums">
              {totals.total} total
            </span>
          </div>
          <div className="space-y-3">
            {STATUS_ORDER.map((status) => {
              const count = byStatus[status] || 0;
              const pct = totals.total > 0 ? Math.round((count / totals.total) * 100) : 0;
              const meta = STATUS_META[status];
              return (
                <div key={status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#334155] dark:text-[#CBD5E1] font-medium">
                      {meta.label}
                    </span>
                    <span className="font-mono text-[#6B7280] dark:text-[#94A3B8] tabular-nums">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1F3F6] dark:bg-[#1D222E] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: meta.dotColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Priority breakdown
            </h2>
            <span className="font-mono text-[11px] text-[#7C8798] tabular-nums">
              active load
            </span>
          </div>
          <div className="space-y-3">
            {[
              TaskPriority.URGENT,
              TaskPriority.HIGH,
              TaskPriority.MEDIUM,
              TaskPriority.LOW,
            ].map((priority) => {
              const count = byPriority[priority] || 0;
              const pct = totals.total > 0 ? Math.round((count / totals.total) * 100) : 0;
              const meta = PRIORITY_META[priority];
              return (
                <div key={priority} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#334155] dark:text-[#CBD5E1] font-medium">
                      {meta.label}
                    </span>
                    <span className="font-mono text-[#6B7280] dark:text-[#94A3B8] tabular-nums">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1F3F6] dark:bg-[#1D222E] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Projects progress + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEEF2] dark:border-[#1E2430] flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Projects
            </h2>
            <span className="text-[11px] font-mono text-[#7C8798] tabular-nums">
              {projects.length}
            </span>
          </div>
          <div className="divide-y divide-[#F1F3F6] dark:divide-[#1B202B]">
            {projects.length === 0 ? (
              <p className="p-6 text-xs text-[#7C8798] text-center">No projects created yet.</p>
            ) : (
              projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(p.id);
                    setActiveView('board');
                  }}
                  className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-[#F8F9FB] dark:hover:bg-[#161B25] transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#7C8798]">{p.key}</span>
                      <span className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                        {p.name}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B7280] dark:text-[#8692A6] truncate mt-0.5">
                      {p.description || 'Collaborative project board'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden sm:flex items-center gap-2 w-28">
                      <div className="h-1.5 flex-1 rounded-full bg-[#F1F3F6] dark:bg-[#1D222E] overflow-hidden">
                        <div
                          className="h-full bg-[#3142C7] dark:bg-[#6B7CFF] rounded-full"
                          style={{ width: `${p.completionRate}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280] tabular-nums w-8 text-right">
                        {p.completionRate}%
                      </span>
                    </div>
                    <span className="font-mono text-[11.5px] text-[#7C8798] tabular-nums">
                      {p.done}/{p.total}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#3142C7] transition-colors" />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEEF2] dark:border-[#1E2430]">
            <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Recent activity
            </h2>
          </div>
          <div className="divide-y divide-[#F1F3F6] dark:divide-[#1B202B] max-h-[320px] overflow-y-auto">
            {recentActivity.length === 0 ? (
              <p className="p-6 text-xs text-[#7C8798] text-center">No recent events yet.</p>
            ) : (
              recentActivity.map((act) => {
                const key = typeof act.metadata?.issueKey === 'string' ? act.metadata.issueKey : '';
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setActiveTaskId(act.taskId)}
                    className="w-full px-5 py-3 text-left flex items-start gap-2.5 hover:bg-[#F8F9FB] dark:hover:bg-[#161B25] transition-colors"
                  >
                    <Avatar user={act.actor} size="xs" />
                    <div className="flex-1 min-w-0 text-xs leading-relaxed">
                      <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                        {act.actor?.name || 'Member'}
                      </span>{' '}
                      <span className="text-[#525C6B] dark:text-[#94A3B8]">
                        {describeActivity(act)}
                      </span>
                      {key && (
                        <span className="font-mono text-[11px] text-[#3142C7] dark:text-[#8191FF] ml-1.5">
                          {key}
                        </span>
                      )}
                      <div className="font-mono text-[10.5px] text-[#8B95A5] mt-0.5">
                        {formatRelativeTime(act.createdAt)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
