<<<<<<< HEAD
# FlowBorad
 Project Management &amp; Team Collaboration Platform
=======
# FlowBoard

**Plan. Collaborate. Deliver.**

A minimalist collaborative project-management SaaS inspired by Linear and Trello, built with a modular Express REST API, Socket.IO real-time room broadcasts, optimistic concurrency (`expectedVersion` with HTTP `409 Conflict` rollback), RBAC workspaces, and a React 19 + Tailwind CSS + TanStack Query + dnd-kit frontend.

## Architecture Overview

```
Browser (React 19 + Vite + TanStack Query + dnd-kit + Socket.IO Client)
   │  REST (/api/v1/*)  +  WebSocket (Socket.IO org/project rooms)
   ▼
Express API (server/modules: auth, organizations, projects, tasks)
   │  Commit state first → broadcast Socket.IO event after commit
   ▼
Atomic Transaction Store (.data/flowboard-db.json in preview)
   └─ Production schema ready in prisma/schema.prisma (PostgreSQL 16 / Neon / Supabase)
```

## Implemented API Endpoints (`/api/v1`)

- **Health**: `GET /api/v1/health`
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/demo`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Organizations & RBAC**: `POST /organizations`, `GET /organizations`, `GET /organizations/:id`, `GET /organizations/:id/members`, `POST /organizations/:id/members`, `PATCH /organizations/:id/members/:userId`, `GET/POST/DELETE /organizations/:id/labels`, `GET /organizations/:id/dashboard`
- **Projects**: `POST/GET /organizations/:orgId/projects`, `GET/PATCH/DELETE /projects/:projectId`
- **Tasks**: `POST/GET /projects/:projectId/tasks`, `GET/PATCH/DELETE /tasks/:taskId`, `PATCH /tasks/:taskId/move`, `POST /tasks/:taskId/comments`, `GET /tasks/:taskId/activity`

## Local Development

```bash
npm install
npm run dev
```

App and API run together on `http://localhost:3000`.

## Deploying to Vercel (Frontend) + Render/Railway (API)

Because FlowBoard uses a persistent Express + Socket.IO backend:

1. **Database (Optional Postgres Upgrade)**: Create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com), set `DATABASE_URL`, and apply `prisma/schema.prisma` (`npx prisma migrate dev`).
2. **Backend API (Render / Railway / Fly.io)**:
   - Deploy this repo with Start Command: `npm start` (or `npx tsx server.ts`).
   - Set environment variables: `NODE_ENV=production`, `JWT_SECRET=<strong-random-string>`, `CLIENT_ORIGIN=https://<your-app>.vercel.app`.
   - Verify `https://<your-api>/api/v1/health` returns `200 OK`.
3. **Frontend (Vercel)**:
   - Import the GitHub repository into Vercel (`vercel.json` is preconfigured).
   - Set `VITE_API_URL=https://<your-api>` (if frontend and API are on separate origins).
   - Deploy and confirm login, Kanban drag-and-drop, and live Socket.IO updates.
>>>>>>> e67d389 (Initial phase)
