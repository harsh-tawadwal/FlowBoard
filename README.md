# FlowBoard

### Plan. Collaborate. Deliver.

**A modern project management and team collaboration platform built for teams that want clarity, ownership, and faster execution.**

FlowBoard brings projects, tasks, team collaboration, and real-time progress tracking into one workspace. Create projects, organize tasks using Kanban boards, collaborate with teammates, and monitor project progress — all from a clean, intuitive interface.

Inspired by the simplicity of Linear and the flexibility of Trello, FlowBoard combines a modern user experience with a scalable backend architecture.

![FlowBoard Banner](docs/screenshots/flowboard-banner.png)

---

## ✨ Key Features

### 1. Workspace & Team Management
- Create and manage multiple workspaces.
- Invite team members and manage workspace membership.
- Role-based access control (RBAC).
- Assign permissions based on member roles.
- View workspace-level project and task statistics.

### 2. Project Management
- Create and manage multiple projects.
- Organize projects within workspaces.
- Track project progress and status.
- View project-specific tasks and activities.
- Manage project ownership and collaboration.

### 3. Kanban Task Management
- Create, update, and delete tasks.
- Organize tasks using customizable workflow statuses.
- Drag and drop tasks across Kanban columns.
- Assign tasks to team members.
- Add labels and descriptions.
- Track task priorities and progress.

### 4. Real-Time Collaboration
- Real-time updates using Socket.IO.
- Broadcast task changes to connected project members.
- Synchronize project activity across multiple clients.
- Organize WebSocket connections using workspace/project rooms.
- Commit database changes before broadcasting events.

### 5. Task Activity & Collaboration
- Add comments to tasks.
- Maintain task activity history.
- Track changes made to tasks.
- View task-level collaboration history.

### 6. Optimistic Concurrency Control
- Prevent conflicting updates from multiple users.
- Use `expectedVersion` to validate task updates.
- Return HTTP `409 Conflict` when stale updates are detected.
- Roll back optimistic UI changes when the server rejects an update.

---

## 📸 Application Preview

> Screenshots below are organized by user workflow. Replace the image paths with actual screenshots captured from your running application.

### Dashboard

Get an overview of workspace activity, projects, tasks, and team progress.

![FlowBoard Dashboard](docs/screenshots/dashboard.png)

### Project Management

Create projects, organize work, and track progress within your workspace.

![FlowBoard Projects](docs/screenshots/projects.png)

### Kanban Board

Visualize your workflow and move tasks between different stages using drag-and-drop interactions.

![FlowBoard Kanban Board](docs/screenshots/kanban-board.png)

### Task Details & Collaboration

Manage task information, assign ownership, add comments, and track activity.

![FlowBoard Task Details](docs/screenshots/task-details.png)

### Workspace & Team Management

Manage workspace members and control access through role-based permissions.

![FlowBoard Workspace](docs/screenshots/workspace.png)

### Real-Time Collaboration

Changes made by one team member are synchronized with other connected users.

![FlowBoard Real-Time Collaboration](docs/screenshots/realtime-collaboration.gif)

---

## 🏗️ System Architecture

FlowBoard follows a modular backend architecture with a React-based frontend and real-time communication layer.

```text
                  CLIENT APPLICATION
        ┌──────────────────────────────────┐
        │          React 19 + Vite          │
        │                                  │
        │  TanStack Query | Tailwind CSS   │
        │  dnd-kit       | Socket.IO Client│
        └────────────────┬─────────────────┘
                         │
              REST API + WebSocket
                         │
        ┌────────────────▼─────────────────┐
        │           EXPRESS API            │
        │                                  │
        │  Authentication & Authorization  │
        │  Organizations & RBAC            │
        │  Project Management               │
        │  Task Management                  │
        │  Comments & Activity              │
        └────────────────┬─────────────────┘
                         │
             ┌───────────▼───────────┐
             │    Data Persistence   │
             │                      │
             │ JSON Transaction     │
             │ Store (Preview)      │
             │                      │
             │ PostgreSQL (Planned  │
             │ Production Upgrade) │
             └──────────────────────┘

                  SOCKET.IO
        ┌──────────────────────────────────┐
        │       Real-Time Event Layer      │
        │                                  │
        │   Workspace / Project Rooms     │
        │   Task Update Broadcasts        │
        │   Live Collaboration Events     │
        └──────────────────────────────────┘
```

### Architecture Highlights

- **Modular backend:** Independent modules for authentication, organizations, projects, and tasks.
- **RESTful API:** Versioned API endpoints under `/api/v1`.
- **Real-time communication:** Socket.IO rooms for project-level event broadcasting.
- **Data consistency:** State changes are committed before corresponding WebSocket events are broadcast.
- **Concurrency management:** Version-based validation to prevent stale updates.
- **Frontend data management:** TanStack Query for server-state synchronization and caching.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS |
| Server State | TanStack Query |
| Drag & Drop | dnd-kit |
| Backend | Node.js, Express.js |
| Real-Time | Socket.IO |
| Authentication | JWT |
| Database Preview | JSON Transaction Store |
| Production Database Schema | PostgreSQL, Prisma |
| Deployment | Vercel, Render / Railway |

---

## 🔌 API Overview

All endpoints are organized under `/api/v1`.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register a user |
| POST | `/auth/login` | Authenticate a user |
| POST | `/auth/demo` | Demo authentication |
| POST | `/auth/refresh` | Refresh authentication |
| POST | `/auth/logout` | Logout |
| GET | `/auth/me` | Get current user |

### Organizations

| Method | Endpoint | Description |
|---|---|---|
| POST | `/organizations` | Create organization |
| GET | `/organizations` | List organizations |
| GET | `/organizations/:id` | Get organization |
| GET | `/organizations/:id/members` | List members |
| POST | `/organizations/:id/members` | Add member |
| PATCH | `/organizations/:id/members/:userId` | Update member role |
| GET | `/organizations/:id/dashboard` | Get dashboard data |

### Projects

| Method | Endpoint | Description |
|---|---|---|
| POST | `/organizations/:orgId/projects` | Create project |
| GET | `/organizations/:orgId/projects` | List projects |
| GET | `/projects/:projectId` | Get project |
| PATCH | `/projects/:projectId` | Update project |
| DELETE | `/projects/:projectId` | Delete project |

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| POST | `/projects/:projectId/tasks` | Create task |
| GET | `/projects/:projectId/tasks` | List tasks |
| GET | `/tasks/:taskId` | Get task |
| PATCH | `/tasks/:taskId` | Update task |
| DELETE | `/tasks/:taskId` | Delete task |
| PATCH | `/tasks/:taskId/move` | Move task |
| POST | `/tasks/:taskId/comments` | Add comment |
| GET | `/tasks/:taskId/activity` | Get activity history |

---

## ⚡ Engineering Challenges & Solutions

### 1. Handling Concurrent Task Updates

**Problem:** Multiple team members can update the same task simultaneously, potentially overwriting each other's changes.

**Solution:** Implemented optimistic concurrency control using an `expectedVersion` field.

- Each update validates the task's current version.
- Successful updates increment the version.
- Stale updates receive a `409 Conflict` response.
- The frontend can revert optimistic changes when the server rejects an update.

### 2. Reliable Real-Time Event Broadcasting

**Problem:** Broadcasting updates before successfully persisting them can result in inconsistent client states.

**Solution:**
- Commit state changes first.
- Broadcast Socket.IO events only after successful commits.
- Use project/workspace rooms to scope updates to relevant collaborators.

### 3. Role-Based Access Control

**Problem:** Different workspace members require different levels of access.

**Solution:**
- Implemented organization membership and role management.
- Enforced authorization at the backend API level.
- Structured access around workspace membership and permissions.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm
- Git

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/YOUR_USERNAME/flowboard.git
cd flowboard
```

**2. Install dependencies**

```bash
npm install
```

**3. Configure environment variables**

Create a `.env` file using the variables required by your server configuration.

Example:

```env
NODE_ENV=development
JWT_SECRET=your_development_secret
CLIENT_ORIGIN=http://localhost:3000
```

**4. Start the application**

```bash
npm run dev
```

**5. Open the application**

```text
http://localhost:3000
```

---

## ☁️ Deployment

FlowBoard uses a deployment architecture that separates the frontend and persistent backend services.

| Component | Suggested Platform |
|---|---|
| Frontend | Vercel |
| Express API | Render / Railway |
| Database Upgrade | Neon / Supabase PostgreSQL |
| Real-Time Server | Persistent Node.js service |

### Backend Environment Variables

```env
NODE_ENV=production
JWT_SECRET=your_secure_random_secret
CLIENT_ORIGIN=https://your-frontend.vercel.app
DATABASE_URL=your_postgresql_connection_string
```

Configure `VITE_API_URL` in the frontend deployment to point to the deployed API.

**Note:** The current preview uses a JSON transaction store. PostgreSQL is represented by the production Prisma schema and requires the corresponding database integration before it can be considered the active persistence layer.

---

## 🗺️ Project Roadmap

- [x] Authentication and user management
- [x] Organization and workspace management
- [x] Role-based access control
- [x] Project management
- [x] Kanban task management APIs
- [x] Real-time Socket.IO integration
- [x] Task comments and activity history
- [x] Optimistic concurrency handling
- [ ] Production PostgreSQL persistence integration
- [ ] Automated integration and end-to-end testing
- [ ] Advanced notifications
- [ ] File attachments
- [ ] Advanced analytics and reporting

---

## 🎯 What This Project Demonstrates

FlowBoard demonstrates practical software engineering concepts beyond basic CRUD development:

- Designing modular REST API architectures.
- Implementing authentication and role-based authorization.
- Building collaborative real-time applications.
- Handling concurrent updates and data consistency.
- Designing scalable project and task management workflows.
- Integrating modern frontend state management.
- Structuring applications for production deployment.

---

## 👨‍💻 Author

**Harsh Tawadwal**

Software Engineer | Full-Stack Developer

- GitHub: [@harsh-tawadwal](https://github.com/harsh-tawadwal)
- LinkedIn: [Harsh Tawadwal](https://linkedin.com/in/harsh-tawadwal)

---

**FlowBoard — Bring your team's work into focus.**
