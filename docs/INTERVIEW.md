# Interview Guide

## 60-second explanation
"DevTrack is a MERN bug tracker. The React/Vite frontend talks to an Express REST API using JWTs; data lives in MongoDB Atlas through Mongoose. Every controller validates input with Zod, checks the user's role and project membership, writes the change, then records an Activity, creates Notifications and emits Socket.IO events to the project's room, so teammates see updates without refreshing. The frontend is deployed on Vercel, the API and sockets on Render, and CORS is driven by one `CLIENT_URL` environment variable."

## Walk-through of one action (report a bug)
1. `BugForm` → `bugsApi.create` (Axios adds `Authorization: Bearer`).
2. `routes/index.js` → `protect` verifies JWT and loads the user.
3. `bugController.createBug`: Zod validates body → `loadProjectForUser` (403 if not member) → `assertMember` for the assignee → `Bug.create`.
4. `emitToProject` → `bug:created` to room `project:<id>` (+ `admins`); `logActivity` stores + emits `activity:new`; `notifyUsers` stores + emits `notification:new` to the assignee only.
5. Other clients' `useRealtime` hook triggers a silent refetch; the dashboard and lists update; a toast appears.

## Key design decisions (be ready to defend)
- **bcryptjs instead of native bcrypt:** same algorithm (cost 12), no native compilation problems on Render.
- **First user is admin:** avoids a public "register as admin" hole; admins promote others.
- **Members array includes owner+manager:** a single `members: userId` query for access control and the Socket.IO rooms.
- **Authorization in controllers + services/access.js**, not only in the UI. Hiding a button is not security.
- **Socket auth uses the same JWT** in the handshake; rooms are joined server-side from the database, so a client can't subscribe to a project it isn't in.
- **Realtime = notify + refetch** (for lists). Simpler and always consistent; comments are patched in place for instant feel.
- **Sort whitelist + regex escaping** prevent arbitrary-field sorting and ReDoS/regex injection in search.
- **History stored inside the bug document** (small, bounded, always read with the bug).
- **Progress is computed with aggregation** so it can never go out of sync with the data.

## Likely questions
**Q: How does authentication work?** Login verifies the bcrypt hash and returns a signed JWT (id, 7d). The client stores it and Axios sends it in the `Authorization` header; `protect` middleware verifies and loads the user. A 401 clears the token and redirects to login.

**Q: Why hash passwords, and what is salting?** So a DB leak doesn't reveal passwords. bcrypt adds a random salt per password and is deliberately slow (cost factor 12) to hinder brute force.

**Q: JWT vs sessions?** JWT is stateless – any instance can verify it, which suits Render/Vercel. Trade-off: can't revoke before expiry without extra work; I'd add short-lived access tokens + refresh tokens in production.

**Q: How is role-based access implemented?** `authorize('admin')` middleware for admin-only routes, and `isProjectLead`/`loadProjectForUser` in controllers for per-project rules (member, manager, reporter).

**Q: How do Socket.IO rooms work here?** On connect the server verifies the JWT, joins `user:<id>`, `admins` (if admin) and `project:<id>` for each membership. Controllers emit to rooms; membership changes call `socketsJoin/socketsLeave` so live sockets update immediately.

**Q: How would you scale Socket.IO horizontally?** Use `@socket.io/redis-adapter` so events are shared across instances, and sticky sessions or websocket-only transport.

**Q: How did you configure CORS for deployment?** `CLIENT_URL` (comma-separated) feeds both `cors()` and `new Server({cors})`. It must match the browser origin exactly. Locally Vite proxies so no CORS is involved.

**Q: Why does the frontend need `VITE_API_URL`?** Vite inlines env vars at build time; the SPA runs in the browser and must know the public API URL. Changing it requires a redeploy.

**Q: How do you prevent NoSQL injection / bad input?** Zod validates and coerces types (so `{ "$gt": "" }` objects are rejected for string fields), ids are regex-checked, Mongoose casts types, search input is regex-escaped.

**Q: What security middleware did you add?** Helmet headers, CORS allow-list, rate limiting on `/api/auth`, body size limit, passwords `select:false`, generic 500 messages in production.

**Q: How is pagination done?** `skip/limit` from validated `page/limit` (max 100) plus `countDocuments` to return `pages` and `total`. For huge collections I'd switch to cursor-based pagination.

**Q: How did you compute dashboard data efficiently?** `$group` aggregations in parallel with `Promise.all`, scoped to the user's accessible project ids; indexes on `project` and `members`.

**Q: What would you improve with more time?** Refresh tokens/httpOnly cookies, Redis adapter, optimistic UI updates, file attachments, E2E tests in CI, code-splitting.

**Q: How did you test?** Jest + Supertest against a real MongoDB (in-memory server) for REST rules and Socket.IO events; a Playwright script for two-user real-time flows. (State exactly which you ran yourself.)
