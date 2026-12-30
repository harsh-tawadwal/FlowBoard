import React, { useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { apiRequest, setAccessToken, ApiError } from '../../lib/api';
import { useUiStore } from '../../stores/uiStore';
import { BrandMark } from '../ui/Primitives';
import type { User } from '../../types';

interface AuthResponse {
  user: User;
  accessToken: string;
}

export function AuthView({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, workspaceName: workspaceName.trim() || undefined };

      const data = await apiRequest<AuthResponse>(
        endpoint,
        { method: 'POST', body: JSON.stringify(body) },
        false
      );
      setAccessToken(data.accessToken);
      onAuthenticated(data.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach server. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoAccess() {
    setError(null);
    setDemoLoading(true);
    try {
      const data = await apiRequest<AuthResponse>('/api/v1/auth/demo', { method: 'POST' }, false);
      setAccessToken(data.accessToken);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to start demo workspace.');
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0B0D11] text-[#0F172A] dark:text-[#F1F5F9] flex flex-col">
      {/* Quiet top bar */}
      <header className="flex items-center justify-between px-6 sm:px-10 h-16 border-b border-[#EAECEF] dark:border-[#1D222C]">
        <div className="flex items-center gap-2.5 text-[#0F172A] dark:text-[#F1F5F9]">
          <BrandMark className="w-5 h-5 text-[#3142C7] dark:text-[#6B7CFF]" />
          <span className="font-display font-semibold tracking-tight text-[15px] whitespace-nowrap">
            FlowBoard
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6472] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap"
          aria-label="Toggle color theme"
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
        </button>
      </header>

      {/* Main split */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left editorial statement */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-display text-3xl sm:text-[40px] font-semibold tracking-[-0.03em] leading-[1.12] text-[#0F172A] dark:text-[#F1F5F9] [text-wrap:balance]">
              Plan. Collaborate. Deliver with calm precision.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#525C6B] dark:text-[#94A3B8] max-w-md">
              A focused workspace for engineering teams — structured Kanban boards, tenant-isolated
              roles, optimistic concurrency, and instant real-time sync.
            </p>
            <div className="pt-2 border-t border-[#E6E8EC] dark:border-[#1E232E] grid grid-cols-3 gap-6 max-w-md">
              <div>
                <div className="font-mono text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  REST v1
                </div>
                <div className="text-xs text-[#6B7280] dark:text-[#8692A6] mt-0.5">
                  Modular API
                </div>
              </div>
              <div>
                <div className="font-mono text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  409 Safe
                </div>
                <div className="text-xs text-[#6B7280] dark:text-[#8692A6] mt-0.5">
                  Optimistic lock
                </div>
              </div>
              <div>
                <div className="font-mono text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  Socket.IO
                </div>
                <div className="text-xs text-[#6B7280] dark:text-[#8692A6] mt-0.5">
                  Live updates
                </div>
              </div>
            </div>
          </div>

          {/* Right auth card */}
          <div className="lg:col-span-6">
            <div className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl p-7 sm:p-8 animate-fb-fade">
              {/* Segmented mode switch */}
              <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#1A1F2B] rounded-lg mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white dark:bg-[#0F131A] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white dark:bg-[#0F131A] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
                      Full name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Lee"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7] dark:focus:border-[#6375F5]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7] dark:focus:border-[#6375F5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7] dark:focus:border-[#6375F5]"
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#CBD5E1] mb-1.5">
                      Workspace name <span className="text-[#9CA3AF] font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Acme Engineering"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#3142C7]/25 focus:border-[#3142C7] dark:focus:border-[#6375F5]"
                    />
                  </div>
                )}

                {error && (
                  <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || demoLoading}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#3142C7] hover:bg-[#2837AD] disabled:opacity-60 text-white text-sm font-medium transition-colors"
                >
                  <span>{loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Workspace'}</span>
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-[11px] text-[#94A3B8]">
                <span className="h-px flex-1 bg-[#EAECEF] dark:bg-[#222734]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[#EAECEF] dark:bg-[#222734]" />
              </div>

              <button
                type="button"
                onClick={handleDemoAccess}
                disabled={loading || demoLoading}
                className="w-full h-10 rounded-lg border border-[#DCE0E6] dark:border-[#2A303E] hover:bg-[#F7F8FA] dark:hover:bg-[#191E29] text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] transition-colors disabled:opacity-60"
              >
                {demoLoading ? 'Opening demo workspace...' : 'Explore demo workspace'}
              </button>
              <p className="mt-2.5 text-center text-[11px] text-[#7C8798] dark:text-[#788496]">
                Opens the seeded Northstar Labs workspace with sample projects and tasks.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
