# DevTrack – Smart Bug Tracking & Project Management System

A full-stack MERN application where software teams create projects, report and assign bugs, manage tasks, discuss in comments and see changes **live** (Socket.IO) without refreshing.

![Dashboard](screenshots/01-dashboard-dark.png)

## 1. Project overview
DevTrack is a multi-user, role-based web app backed by MongoDB. Data is stored in the database (no mock data), authentication uses JWT + bcrypt, and every mutation is pushed to other authorized users in real time.

## 2. Problem statement
Small development teams track bugs in chat threads and spreadsheets: ownership is unclear, priorities get lost, nobody knows project progress and people only discover changes when they ask.

## 3. Proposed solution
One shared workspace: projects with members → bugs & tasks with priority/status/assignee → comments and history → live notifications and a dashboard that shows progress.

## 4. Features
- **Auth:** register, login, logout, JWT, bcrypt hashing, protected routes, profile + password change, roles *admin* / *developer*
- **Dashboard:** total projects/bugs, open/resolved bugs, in-progress & assigned tasks, bug-priority chart, bug-status chart, project-progress chart, recent activity (all from MongoDB aggregations)
- **Projects:** create/edit/delete (cascade), members, manager, deadline, status, computed progress, search/filter/sort
- **Bugs:** title, description, reproduction steps, expected/actual result, priority, status, assignee, due date, change history, search + filters (status, priority, assignee, project) + sorting + pagination
- **Tasks:** assignee, status, priority, deadline, completion %
- **Real time:** live bug/task/comment/project updates, toast + bell notifications, live dashboard refresh, activity log
- **UX:** responsive sidebar (mobile drawer), dark/light theme, loading/empty/error states, confirmation dialogs, toasts

## 5. Technology stack
| Layer | Tech |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS 3, React Router 6, Axios, Context API, Recharts, Socket.IO client |
| Backend | Node.js, Express 4, Mongoose 8, JWT, bcryptjs, Zod validation, Helmet, CORS, express-rate-limit, Socket.IO |
| Database | MongoDB Atlas |
| Tests | Jest, Supertest, socket.io-client, mongodb-memory-server |
| Hosting | Vercel (frontend), Render (backend), Atlas (DB) |

## 6. System architecture
```mermaid
flowchart LR
  U[Browser / Phone] -->|HTTPS REST + JWT| V[Vercel: React SPA]
  V -->|axios /api| R[Render: Express API]
  V <-->|WebSocket, JWT auth| S[Socket.IO server in same Node process]
  R --> M[(MongoDB Atlas)]
  S --- R
```
Request flow: `route → protect (JWT) → authorize (role) → controller (Zod validation + project-membership check) → Mongoose → response`. After a write the controller logs an Activity, creates Notifications and emits Socket.IO events to the project room.

## 7. Folder structure
```
devtrack-mern-bug-tracking-system/
├── backend/
│   ├── config/        env + db connection
│   ├── controllers/   auth, user, project, bug, task, comment, notification, dashboard
│   ├── middleware/    auth (protect/authorize), validate, error handling
│   ├── models/        User, Project, Bug, Task, Comment, Notification, Activity
│   ├── routes/        single API router
│   ├── services/      access control, activity+notifications, realtime emitter
│   ├── sockets/       Socket.IO server (JWT handshake, rooms)
│   ├── tests/         Jest + Supertest suites
│   ├── utils/         ApiError, asyncHandler, helpers
│   ├── app.js         Express app   ·   server.js  entry point
│   └── .env.example
├── frontend/
│   └── src/ components · pages · layouts · context · hooks · services · utils
│   └── .env.example · vercel.json
├── docs/              API.md · DATABASE.md · DEPLOYMENT.md · INTERVIEW.md · CODE0_TEMPLATE.md · e2e/
├── screenshots/
├── render.yaml
└── README.md
```

## 8. Database models
See [docs/DATABASE.md](docs/DATABASE.md) (User, Project, Bug, Task, Comment, Notification, Activity + relationships).

## 9. API endpoints
Full reference with access rules: [docs/API.md](docs/API.md). Summary: `/api/auth`, `/api/users`, `/api/projects`, `/api/bugs`, `/api/tasks`, `/api/comments`, `/api/notifications`, `/api/activities`, `/api/dashboard`, `/api/health`.

**Roles:** the first registered account becomes *admin*; later accounts are *developers* (so nobody can self-register as admin). Admins create/delete projects and promote users on the Team page. Project managers can edit their project. Members can report/update bugs and tasks in their projects only.

## 10. Installation & local development
Requirements: Node 18+, a MongoDB Atlas free cluster (or local MongoDB).

```bash
git clone https://github.com/<your-username>/devtrack-mern-bug-tracking-system.git
cd devtrack-mern-bug-tracking-system

# Backend
cd backend
npm install
cp .env.example .env        # then edit MONGODB_URI and JWT_SECRET
npm run dev                 # http://localhost:5000  (health: /api/health)

# Frontend (new terminal)
cd frontend
npm install
cp .env.example .env        # leave VITE_API_URL empty locally
npm run dev                 # http://localhost:5173
```
Open http://localhost:5173 → **Register** (first user = admin).
Tip: use two different browsers (or one normal + one private window) with two accounts to watch real-time updates.

## 11. Environment configuration
| File | Variable | Purpose |
|---|---|---|
| `backend/.env` | `MONGODB_URI` | Atlas connection string |
| | `JWT_SECRET` | signing key (≥ 32 chars in production) |
| | `JWT_EXPIRES_IN` | token lifetime (default 7d) |
| | `CLIENT_URL` | allowed frontend origin(s), comma separated – used for CORS **and** Socket.IO |
| | `PORT`, `NODE_ENV` | server port / mode |
| `frontend/.env` | `VITE_API_URL` | backend base URL in production (empty in dev; Vite proxies `/api` and `/socket.io`) |

No secrets are committed; only `.env.example` files are tracked.

## 12. MongoDB Atlas, Render and Vercel deployment
Step-by-step guide with troubleshooting: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** (Atlas user + `0.0.0.0/0` network access → Render Blueprint `render.yaml` → Vercel with `VITE_API_URL` → set `CLIENT_URL` on Render).

## 13. Screenshots
| | |
|---|---|
| ![](screenshots/01-dashboard-dark.png) | ![](screenshots/02-dashboard-light.png) |
| ![](screenshots/03-bugs-list.png) | ![](screenshots/04-bug-detail.png) |
| ![](screenshots/05-projects.png) | ![](screenshots/06-project-detail.png) |
| ![](screenshots/07-mobile-menu.png) | |

(Captured from a local run. Add screenshots of the deployed app after you deploy.)

## 14. Testing
**Backend automated tests** (`cd backend && npm test`): 15 Jest + Supertest tests covering registration (first user admin, duplicate email, validation), login, JWT-protected routes, role-based access (admin-only project creation, non-member 403), project search/update/cascade delete, bug CRUD + history + filters + pagination, assignee validation, task completion logic, comments, notifications, dashboard aggregates, and Socket.IO (authenticated sockets, live `bug:created` / `notification:new` / `activity:new` / `comment:created`, and that non-members receive nothing).
> The tests use `mongodb-memory-server`, which downloads a MongoDB binary on first run (needs internet).

**Browser end-to-end run:** `docs/e2e/e2e.py` (Playwright, Python) drove two real browser sessions against the built frontend + API + MongoDB: 19 checks – registration, login/logout, session persistence, protected-route redirect, project creation, bug reporting, live toast/dashboard/comment/status updates between two users, search & filters, tasks, dark theme, mobile drawer.

**Test results:** see the testing report in the delivery message – both suites were run and passed locally before packaging. They were run against a local MongoDB, **not** against Atlas/Render/Vercel. Re-run them yourself and record the output; do not cite results you haven't reproduced.

## 15. Code0 AI development experience
See [docs/CODE0_TEMPLATE.md](docs/CODE0_TEMPLATE.md) – **to be completed by the author with real Code0 usage** (prompts, what it helped with, what was independently verified). Paste the finished version here before submitting.

<!-- Replace this comment with your completed Code0 section -->

## 16. Known limitations
- JWT stored in `localStorage` (simple; vulnerable to XSS) and no refresh-token flow; logout is client-side.
- Render free tier sleeps when idle → first request is slow; Socket.IO scales on one instance only (multi-instance needs a Redis adapter).
- Realtime pages refetch data when an event arrives (simple and consistent, not delta-patching).
- No file attachments, e-mail notifications, or password reset.
- Priority sorting is not offered (enum would sort alphabetically); bug due-date sort puts bugs without a date first in ascending order.
- Frontend bundle is ~770 kB (no code-splitting yet).
- Hosted deployment has not been verified by the author of this code; follow docs/DEPLOYMENT.md and check the live URLs.

## 17. Future enhancements
Kanban drag-and-drop, file attachments, email/Slack notifications, password reset, refresh tokens + httpOnly cookies, Redis adapter for Socket.IO, audit export (CSV), time tracking, code-splitting.

## 18. Links
- **Live application URL:** _add after deploying_ → `https://<your-app>.vercel.app`
- **Backend API URL:** _add after deploying_ → `https://<your-api>.onrender.com`
- **GitHub repository URL:** _add after publishing_ → `https://github.com/<your-username>/devtrack-mern-bug-tracking-system`
# devtrack-mern-bug-tracking-system
