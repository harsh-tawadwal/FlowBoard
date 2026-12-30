import React, { useState } from 'react';
import { CheckCircle2, CircleDashed, Copy, Check, Activity } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface HealthResult {
  status: string;
  service: string;
  uptimeSeconds: number;
  timestamp: string;
}

const MILESTONES = [
  {
    id: 'M1',
    title: 'Environment & Repository',
    status: 'built' as const,
    note: 'React 19, Vite, Tailwind v4, Express, TypeScript, .env.example, and docker-compose.yml ready.',
  },
  {
    id: 'M2',
    title: 'API Foundation & Health',
    status: 'built' as const,
    note: 'Helmet, CORS, rate limiting, centralized error handler, Zod validation, and GET /api/v1/health.',
  },
  {
    id: 'M3',
    title: 'Database Model (Prisma v6)',
    status: 'scaffolded' as const,
    note: 'Production prisma/schema.prisma included with all enums, unique constraints, and indexes. Live app uses an atomic JSON transaction store until Postgres is connected.',
  },
  {
    id: 'M4',
    title: 'Authentication & Workspace RBAC',
    status: 'built' as const,
    note: 'scrypt password hashing, short-lived JWT + HttpOnly refresh cookie rotation, CSRF origin check, OWNER/ADMIN/MEMBER isolation.',
  },
  {
    id: 'M5',
    title: 'Projects & Task REST APIs',
    status: 'built' as const,
    note: 'Full /api/v1 CRUD, transaction-safe issueNumber allocation, filters, sorting, pagination, comments, and activity endpoints.',
  },
  {
    id: 'M6',
    title: 'Frontend Dashboard & Kanban',
    status: 'built' as const,
    note: 'Workspace switcher, project nav, Overview, Kanban board, Issues table, Task Drawer, TanStack Query, Zustand, and Dark Mode.',
  },
  {
    id: 'M7',
    title: 'Drag-and-Drop & Concurrency',
    status: 'built' as const,
    note: 'Accessible dnd-kit pointer + keyboard reordering with floating-point positions, optimistic UI, and HTTP 409 rollback.',
  },
  {
    id: 'M8',
    title: 'Comments, Activity & Real-Time',
    status: 'built' as const,
    note: 'Socket.IO authenticated rooms emitting task:created, task:updated, task:moved, comment:created, and activity:created after commit.',
  },
  {
    id: 'M9',
    title: 'Search, Analytics & Performance',
    status: 'built' as const,
    note: 'Debounced search, URL-synced filters, cursor pagination in Issues view, and live dashboard metric aggregations.',
  },
  {
    id: 'M10',
    title: 'Automated Tests (Vitest/Playwright)',
    status: 'next' as const,
    note: 'Recommended next portfolio step after pushing to GitHub: add Supertest route tests and Playwright drag-and-drop specs.',
  },
  {
    id: 'M11',
    title: 'Vercel & Cloud Deployment',
    status: 'scaffolded' as const,
    note: 'vercel.json and README.md deployment guide are preconfigured. Connect GitHub → Vercel (web) and Render/Railway (API).',
  },
];

const ENV_SNIPPET = `# Frontend (Vercel Environment Variables)
VITE_API_URL=https://your-flowboard-api.onrender.com

# Backend API (Render / Railway Environment Variables)
NODE_ENV=production
PORT=3000
CLIENT_ORIGIN=https://your-flowboard.vercel.app
DATABASE_URL=postgresql://user:pass@host/flowboard?sslmode=require`;

export function DeployRoadmapView() {
  const [health, setHealth] = useState<HealthResult | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function checkHealth() {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const res = await apiRequest<HealthResult>('/api/v1/health');
      setHealth(res);
    } catch {
      setHealthError('Could not reach /api/v1/health');
    } finally {
      setHealthLoading(false);
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(ENV_SNIPPET);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const builtCount = MILESTONES.filter((m) => m.status === 'built').length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-7 space-y-8 animate-fb-fade">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
            Build progress & Vercel deploy guide
          </h1>
          <p className="text-sm text-[#5B6472] dark:text-[#94A3B8] mt-1">
            {builtCount} of 11 roadmap milestones live in this build · Ready to push to GitHub and deploy.
          </p>
        </div>

        <button
          type="button"
          onClick={checkHealth}
          disabled={healthLoading}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#12161E] text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F7F8FA] dark:hover:bg-[#191E28] transition-colors"
        >
          <Activity className="w-3.5 h-3.5 text-[#3142C7] dark:text-[#7D8EFF]" />
          <span>{healthLoading ? 'Checking...' : 'Check /api/v1/health'}</span>
        </button>
      </div>

      {health && (
        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2 font-mono">
          <span>
            200 OK · service: {health.service} · status: {health.status}
          </span>
          <span className="tabular-nums">uptime: {health.uptimeSeconds}s</span>
        </div>
      )}
      {healthError && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
          {healthError}
        </div>
      )}

      {/* Milestones table */}
      <section className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#ECEEF2] dark:border-[#1E2430] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
          Roadmap milestones
        </div>
        <div className="divide-y divide-[#F1F3F6] dark:divide-[#1B202B]">
          {MILESTONES.map((m) => (
            <div key={m.id} className="px-5 py-3.5 flex items-start gap-3">
              {m.status === 'built' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <CircleDashed className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    <span className="font-mono text-xs text-[#7C8798] mr-2">{m.id}</span>
                    {m.title}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      m.status === 'built'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : m.status === 'scaffolded'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {m.status === 'built'
                      ? 'Built & Live'
                      : m.status === 'scaffolded'
                      ? 'Config Ready'
                      : 'Next Step'}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] dark:text-[#8692A6] mt-0.5 leading-relaxed">
                  {m.note}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Deployment instructions */}
      <section className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl p-5 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            How to deploy FlowBoard live
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#8692A6]">
            Vercel hosts the React SPA while Render or Railway runs the persistent Express + Socket.IO API.
          </p>
        </div>

        <ol className="space-y-3 text-[13px] text-[#334155] dark:text-[#CBD5E1] list-decimal list-inside leading-relaxed">
          <li>
            <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Push to GitHub</span> — commit the repository and verify <span className="font-mono text-xs">vercel.json</span> and <span className="font-mono text-xs">prisma/schema.prisma</span> are included.
          </li>
          <li>
            <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Deploy the Express + Socket.IO API</span> on Render or Railway using <span className="font-mono text-xs">npx tsx server.ts</span> as the start command and set <span className="font-mono text-xs">CLIENT_ORIGIN</span> to your Vercel URL.
          </li>
          <li>
            <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Deploy the frontend on Vercel</span> — import the repo, keep build command <span className="font-mono text-xs">npm run build</span> and output directory <span className="font-mono text-xs">dist</span>, and add <span className="font-mono text-xs">VITE_API_URL</span>.
          </li>
          <li>
            <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">Upgrade to managed PostgreSQL (optional)</span> — provision a free DB on Neon or Supabase and run Prisma migrations against <span className="font-mono text-xs">prisma/schema.prisma</span>.
          </li>
        </ol>

        <div className="rounded-lg bg-[#0F1218] text-[#E2E8F0] p-4 relative">
          <button
            type="button"
            onClick={copySnippet}
            className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#CBD5E1] hover:bg-white/10 transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <pre className="font-mono text-[11.5px] leading-relaxed overflow-x-auto pr-16">
            {ENV_SNIPPET}
          </pre>
        </div>
      </section>
    </div>
  );
}
