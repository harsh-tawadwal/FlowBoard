import React, { useEffect, useMemo, useState } from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiRequest, setAccessToken, ApiError } from './lib/api';
import { useUiStore } from './stores/uiStore';
import { useSocket } from './hooks/useSocket';
import { AuthView } from './components/auth/AuthView';
import { AppShell } from './components/layout/AppShell';
import { KanbanBoard } from './components/board/KanbanBoard';
import { TaskDrawer } from './components/board/TaskDrawer';
import { OverviewDashboard } from './components/views/OverviewDashboard';
import { IssuesListView } from './components/views/IssuesListView';
import { TeamSettingsView } from './components/views/TeamSettingsView';
import { DeployRoadmapView } from './components/views/DeployRoadmapView';
import { CreateProjectModal } from './components/modals/CreateProjectModal';
import { CreateTaskModal } from './components/modals/CreateTaskModal';
import { BrandMark, ToastViewport } from './components/ui/Primitives';
import type { Label, Member, Organization, Project, User } from './types';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) return false;
        return count < 2;
      },
    },
  },
});

interface ProjectsPage {
  items: Project[];
  page: number;
  limit: number;
  total: number;
}

function FlowBoardWorkspace({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => void;
}) {
  const qc = useQueryClient();
  const activeView = useUiStore((s) => s.activeView);
  const selectedOrgId = useUiStore((s) => s.selectedOrgId);
  const setSelectedOrgId = useUiStore((s) => s.setSelectedOrgId);
  const selectedProjectId = useUiStore((s) => s.selectedProjectId);
  const setSelectedProjectId = useUiStore((s) => s.setSelectedProjectId);
  const activeTaskId = useUiStore((s) => s.activeTaskId);
  const setActiveTaskId = useUiStore((s) => s.setActiveTaskId);
  const pushToast = useUiStore((s) => s.pushToast);

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newTaskOpen, setNewTaskOpen] = useState(false);

  const { data: organizations = [], isLoading: orgsLoading } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => apiRequest<Organization[]>('/api/v1/organizations'),
  });

  useEffect(() => {
    if (organizations.length > 0) {
      const exists = organizations.some((o) => o.id === selectedOrgId);
      if (!selectedOrgId || !exists) {
        setSelectedOrgId(organizations[0].id);
      }
    }
  }, [organizations, selectedOrgId, setSelectedOrgId]);

  const activeOrg = useMemo(
    () => organizations.find((o) => o.id === selectedOrgId) || organizations[0] || null,
    [organizations, selectedOrgId]
  );

  const { data: projectsPage } = useQuery({
    queryKey: ['projects', activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: () =>
      apiRequest<ProjectsPage>(`/api/v1/organizations/${activeOrg!.id}/projects?limit=50`),
  });

  const projects = projectsPage?.items ?? [];

  useEffect(() => {
    if (projects.length > 0) {
      const exists = projects.some((p) => p.id === selectedProjectId);
      if (!selectedProjectId || !exists) {
        setSelectedProjectId(projects[0].id);
      }
    }
  }, [projects, selectedProjectId, setSelectedProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  );

  const { data: members = [] } = useQuery({
    queryKey: ['members', activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: () => apiRequest<Member[]>(`/api/v1/organizations/${activeOrg!.id}/members`),
  });

  const { data: labels = [] } = useQuery({
    queryKey: ['labels', activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: () => apiRequest<Label[]>(`/api/v1/organizations/${activeOrg!.id}/labels`),
  });

  // Connect real-time Socket.IO client & join authorized rooms
  useSocket(activeOrg?.id ?? null, activeProject?.id ?? null, true);

  const createOrgMutation = useMutation({
    mutationFn: (name: string) =>
      apiRequest<Organization>('/api/v1/organizations', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['organizations'] });
      setSelectedOrgId(created.id);
      pushToast(`Created workspace ${created.name}`, 'success');
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Unable to create workspace', 'error');
    },
  });

  if (orgsLoading || !activeOrg) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0B0D11]">
        <div className="flex items-center gap-2.5 text-sm text-[#64748B]">
          <BrandMark className="w-5 h-5 text-[#3142C7] animate-pulse" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell
        user={user}
        organizations={organizations}
        activeOrg={activeOrg}
        projects={projects}
        activeProject={activeProject}
        onCreateOrg={async (name) => {
          await createOrgMutation.mutateAsync(name);
        }}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onOpenNewTask={() => setNewTaskOpen(true)}
        onLogout={onLogout}
      >
        {activeView === 'overview' && (
          <OverviewDashboard
            orgId={activeOrg.id}
            onOpenNewProject={() => setNewProjectOpen(true)}
          />
        )}
        {activeView === 'board' && (
          <KanbanBoard
            orgId={activeOrg.id}
            project={activeProject}
            members={members}
            onOpenNewProject={() => setNewProjectOpen(true)}
          />
        )}
        {activeView === 'issues' && (
          <IssuesListView
            orgId={activeOrg.id}
            project={activeProject}
            members={members}
          />
        )}
        {activeView === 'team' && (
          <TeamSettingsView
            org={activeOrg}
            members={members}
            labels={labels}
            currentUserId={user.id}
          />
        )}
        {activeView === 'roadmap' && <DeployRoadmapView />}
      </AppShell>

      <TaskDrawer
        taskId={activeTaskId}
        orgId={activeOrg.id}
        members={members}
        labels={labels}
        onClose={() => setActiveTaskId(null)}
      />

      <CreateProjectModal
        orgId={activeOrg.id}
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
      />

      <CreateTaskModal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        projects={projects}
        defaultProjectId={activeProject?.id ?? null}
        members={members}
        labels={labels}
        orgId={activeOrg.id}
      />
    </>
  );
}

function AppRoot() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const setActiveTaskId = useUiStore((s) => s.setActiveTaskId);
  const setSelectedOrgId = useUiStore((s) => s.setSelectedOrgId);
  const setSelectedProjectId = useUiStore((s) => s.setSelectedProjectId);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ user: User; accessToken: string }>(
      '/api/v1/auth/refresh',
      { method: 'POST' },
      false
    )
      .then((data) => {
        if (!cancelled && data?.accessToken && data?.user) {
          setAccessToken(data.accessToken);
          setUser(data.user);
        }
      })
      .catch(() => {
        // No active session; display auth view
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST' }, false);
    } catch {
      // proceed with local cleanup
    }
    setAccessToken(null);
    setUser(null);
    setActiveTaskId(null);
    setSelectedOrgId(null);
    setSelectedProjectId(null);
    queryClient.clear();
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0B0D11]">
        <div className="flex items-center gap-2.5 text-sm text-[#64748B]">
          <BrandMark className="w-5 h-5 text-[#3142C7]" />
          <span className="font-display font-medium">FlowBoard</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {user ? (
        <FlowBoardWorkspace user={user} onLogout={handleLogout} />
      ) : (
        <AuthView onAuthenticated={(nextUser) => setUser(nextUser)} />
      )}
      <ToastViewport />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppRoot />
    </QueryClientProvider>
  );
}
