import React, { useState } from 'react';
import {
  LayoutDashboard,
  Kanban,
  ListTodo,
  Users,
  Rocket,
  Plus,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
  Check,
} from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { Avatar, BrandMark } from '../ui/Primitives';
import type { AppView, Organization, Project, User } from '../../types';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'issues', label: 'Issues', icon: ListTodo },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'roadmap', label: 'Deploy Guide', icon: Rocket },
];

export function AppShell({
  user,
  organizations,
  activeOrg,
  projects,
  activeProject,
  onCreateOrg,
  onOpenNewProject,
  onOpenNewTask,
  onLogout,
  children,
}: {
  user: User;
  organizations: Organization[];
  activeOrg: Organization | null;
  projects: Project[];
  activeProject: Project | null;
  onCreateOrg: (name: string) => Promise<void>;
  onOpenNewProject: () => void;
  onOpenNewTask: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const activeView = useUiStore((s) => s.activeView);
  const setActiveView = useUiStore((s) => s.setActiveView);
  const setSelectedOrgId = useUiStore((s) => s.setSelectedOrgId);
  const setSelectedProjectId = useUiStore((s) => s.setSelectedProjectId);
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const socketStatus = useUiStore((s) => s.socketStatus);

  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');

  async function handleAddOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    await onCreateOrg(newOrgName.trim());
    setNewOrgName('');
    setCreatingOrg(false);
    setOrgMenuOpen(false);
  }

  const viewTitle =
    activeView === 'board' || activeView === 'issues'
      ? activeProject?.name || 'Projects'
      : NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Overview';

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#F4F5F7] dark:bg-[#0F1218] border-r border-[#E6E8EC] dark:border-[#1E232E] select-none">
      {/* Workspace switcher */}
      <div className="p-3 relative">
        <button
          type="button"
          onClick={() => setOrgMenuOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-[#EAECEF] dark:hover:bg-[#191E28] transition-colors"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <BrandMark className="w-[18px] h-[18px] text-[#3142C7] dark:text-[#6B7CFF] shrink-0" />
            <span className="font-display text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
              {activeOrg?.name || 'FlowBoard'}
            </span>
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
        </button>

        {orgMenuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOrgMenuOpen(false)} />
            <div className="absolute left-3 right-3 top-14 z-40 bg-white dark:bg-[#161A23] border border-[#E2E5EB] dark:border-[#262D3B] rounded-lg shadow-sm p-1.5 animate-fb-fade">
              <div className="px-2 py-1 text-[11px] font-medium text-[#7C8798]">Workspaces</div>
              {organizations.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrgId(org.id);
                    setOrgMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left rounded-md text-xs text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#202634] transition-colors"
                >
                  <span className="truncate font-medium">{org.name}</span>
                  {org.id === activeOrg?.id && (
                    <Check className="w-3.5 h-3.5 text-[#3142C7] dark:text-[#7D8EFF] shrink-0" />
                  )}
                </button>
              ))}
              <div className="my-1 h-px bg-[#ECEEF2] dark:bg-[#242A37]" />
              {creatingOrg ? (
                <form onSubmit={handleAddOrg} className="p-1 space-y-1.5">
                  <input
                    autoFocus
                    type="text"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder="Workspace name"
                    className="w-full h-8 px-2 text-xs rounded-md border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] focus:outline-none focus:border-[#3142C7]"
                  />
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setCreatingOrg(false)}
                      className="px-2 py-1 text-[11px] text-[#64748B]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-2 py-1 text-[11px] font-medium bg-[#3142C7] text-white rounded"
                    >
                      Create
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreatingOrg(true)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-[#525C6B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#202634] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New workspace</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Primary navigation */}
      <nav className="px-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#191E29] text-[#0F172A] dark:text-[#F1F5F9] font-medium border border-[#E6E8EC] dark:border-[#242A37]'
                  : 'text-[#525C6B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#EAECEF]/70 dark:hover:bg-[#171C26] border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-[#3142C7] dark:text-[#7D8EFF]' : 'text-[#7C8798] dark:text-[#6B778D]'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Projects section */}
      <div className="mt-6 px-3 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between px-2.5 mb-1.5">
          <span className="text-[11px] font-medium text-[#7C8798] dark:text-[#6B778D]">
            Projects
          </span>
          <button
            type="button"
            onClick={onOpenNewProject}
            className="text-[#7C8798] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] p-0.5 rounded transition-colors"
            title="Create project"
            aria-label="Create project"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-0.5">
          {projects.map((p) => {
            const isSelected = p.id === activeProject?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedProjectId(p.id);
                  if (activeView !== 'board' && activeView !== 'issues') {
                    setActiveView('board');
                  }
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
                  isSelected
                    ? 'bg-[#E9ECF2] dark:bg-[#1C212E] text-[#0F172A] dark:text-[#F1F5F9] font-medium'
                    : 'text-[#525C6B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#EAECEF]/60 dark:hover:bg-[#171C26]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] text-[#7C8798] dark:text-[#6B778D] w-9 text-left shrink-0">
                    {p.key}
                  </span>
                  <span className="truncate">{p.name}</span>
                </span>
                <span className="font-mono text-[11px] text-[#8B95A5] tabular-nums shrink-0">
                  {p.taskCount ?? 0}
                </span>
              </button>
            );
          })}
          {projects.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewProject}
              className="w-full text-left px-2.5 py-2 text-xs text-[#7C8798] hover:text-[#3142C7] transition-colors"
            >
              + Add your first project
            </button>
          )}
        </div>
      </div>

      {/* Footer account bar */}
      <div className="p-3 border-t border-[#E6E8EC] dark:border-[#1E232E] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar user={user} size="sm" />
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
              {user.name}
            </div>
            <div className="text-[11px] text-[#7C8798] dark:text-[#788496] truncate">
              {activeOrg?.role ? activeOrg.role.charAt(0) + activeOrg.role.slice(1).toLowerCase() : 'Member'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#EAECEF] dark:hover:bg-[#191E28] transition-colors"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded-md text-[#64748B] hover:text-red-600 dark:hover:text-red-400 hover:bg-[#EAECEF] dark:hover:bg-[#191E28] transition-colors"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#FAFAFA] dark:bg-[#0B0D11]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[244px] shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile drawer sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-[264px] max-w-[85vw] h-full z-10">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-3 right-3 z-20 p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Crisp single-line Top Bar */}
        <header className="h-14 shrink-0 px-4 sm:px-6 border-b border-[#E6E8EC] dark:border-[#1E232E] bg-white dark:bg-[#0D1016] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#525C6B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#7C8798] dark:text-[#788496] hidden sm:inline truncate whitespace-nowrap">
                {activeOrg?.name || 'Workspace'}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate whitespace-nowrap">
                {viewTitle}
              </span>
              {activeProject && (activeView === 'board' || activeView === 'issues') && (
                <span className="font-mono text-[11px] text-[#7C8798] hidden md:inline whitespace-nowrap">
                  {activeProject.key}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Real Socket.IO connection indicator */}
            <div
              className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#6B7280] dark:text-[#8692A6] whitespace-nowrap"
              title={`Real-time sync: ${socketStatus}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  socketStatus === 'connected'
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : socketStatus === 'connecting'
                    ? 'bg-amber-500'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
              <span>
                {socketStatus === 'connected'
                  ? 'Live'
                  : socketStatus === 'connecting'
                  ? 'Syncing'
                  : 'Offline'}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenNewTask}
              disabled={!activeProject}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#3142C7] hover:bg-[#2837AD] disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        {/* Scrollable page content */}
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
