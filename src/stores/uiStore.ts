import { create } from 'zustand';
import type { AppView } from '../types';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export type SocketStatus = 'disconnected' | 'connecting' | 'connected';

interface UiState {
  theme: 'light' | 'dark';
  activeView: AppView;
  selectedOrgId: string | null;
  selectedProjectId: string | null;
  activeTaskId: string | null;
  sidebarOpen: boolean;
  socketStatus: SocketStatus;
  toasts: ToastItem[];
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setActiveView: (view: AppView) => void;
  setSelectedOrgId: (id: string | null) => void;
  setSelectedProjectId: (id: string | null) => void;
  setActiveTaskId: (id: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  setSocketStatus: (status: SocketStatus) => void;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('flowboard_theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return 'light';
}

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    window.localStorage.setItem('flowboard_theme', theme);
  } catch {
    // ignore storage errors
  }
}

export const useUiStore = create<UiState>((set, get) => {
  const initialTheme = getInitialTheme();
  applyThemeClass(initialTheme);

  return {
    theme: initialTheme,
    activeView: 'board',
    selectedOrgId: null,
    selectedProjectId: null,
    activeTaskId: null,
    sidebarOpen: false,
    socketStatus: 'disconnected',
    toasts: [],
    setTheme: (theme) => {
      applyThemeClass(theme);
      set({ theme });
    },
    toggleTheme: () => {
      const next = get().theme === 'light' ? 'dark' : 'light';
      applyThemeClass(next);
      set({ theme: next });
    },
    setActiveView: (activeView) => set({ activeView, sidebarOpen: false }),
    setSelectedOrgId: (selectedOrgId) => set({ selectedOrgId, selectedProjectId: null, activeTaskId: null }),
    setSelectedProjectId: (selectedProjectId) => set({ selectedProjectId, activeTaskId: null, sidebarOpen: false }),
    setActiveTaskId: (activeTaskId) => set({ activeTaskId }),
    setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
    setSocketStatus: (socketStatus) => set({ socketStatus }),
    pushToast: (message, tone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      set((state) => ({ toasts: [...state.toasts.slice(-3), { id, tone, message }] }));
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },
    dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  };
});
