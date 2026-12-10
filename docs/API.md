# API Reference

Base URL: `http://localhost:5000/api` (dev) · `https://<render-app>.onrender.com/api` (prod).
All routes except register/login need `Authorization: Bearer <jwt>`. Errors are JSON: `{ "message": "...", "details": [...] }`.

Status codes: `200` OK · `201` created · `400` validation error / bad id · `401` unauthenticated · `403` forbidden · `404` not found · `409` duplicate · `500` server error.

## Auth
| Method | Path | Access | Body / notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{name, email, password(≥8)}` → `{token, user}`. First user ever = `admin`, others `developer`. |
| POST | `/auth/login` | public | `{email, password}` → `{token, user}` |
| GET | `/auth/me` | auth | current user |
| PUT | `/auth/profile` | auth | `{name?, title?, bio?, password?, currentPassword?}` |

## Users
| GET | `/users` | auth | list (id, name, email, role) for pickers |
|---|---|---|---|
| PATCH | `/users/:id/role` | admin | `{role: "admin"|"developer"}` |

## Projects
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/projects` | auth | Query: `search, status, sort(createdAt|deadline|name, prefix - for desc), page, limit`. Developers see only their projects. Includes computed `progress`. |
| POST | `/projects` | admin | `{name, description?, manager?, members?[], deadline?}` |
| GET | `/projects/:id` | member/admin | adds `bugCount`, `taskCount` |
| PUT | `/projects/:id` | admin or project manager | partial update incl. `members`, `status` |
| DELETE | `/projects/:id` | admin | cascades bugs, tasks, comments, activity, notifications |

## Bugs
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/bugs` | auth | Query: `project, status, priority, assignee(me|unassigned|<userId>), search, sort(createdAt|dueDate|updatedAt), page, limit` |
| POST | `/bugs` | project member | `{project, title, description, stepsToReproduce?, expectedResult?, actualResult?, priority?, status?, assignee?, dueDate?}` – assignee must be a project member |
| GET | `/bugs/:id` | project member | includes `history` |
| PUT | `/bugs/:id` | project member | partial; changes to title/status/priority/assignee are appended to `history` |
| DELETE | `/bugs/:id` | admin, project manager or reporter | |

## Tasks
Same shape as bugs: `GET/POST /tasks`, `GET/PUT/DELETE /tasks/:id`. Fields: `project, title, description, status(todo|in_progress|done), priority, assignee, deadline, completion(0-100)`. Status `done` forces completion 100; moving to `todo` resets it to 0.

## Comments
| GET | `/comments?targetType=bug|task&target=<id>` | project member | |
|---|---|---|---|
| POST | `/comments` | project member | `{targetType, target, text}` |
| DELETE | `/comments/:id` | author or admin | |

## Notifications / Activity / Dashboard
| GET | `/notifications` | auth | own notifications, `unread` count, paginated |
|---|---|---|---|
| PATCH | `/notifications/:id/read`, `/notifications/read-all` | auth | |
| GET | `/activities?project=<id>` | member | last 50 events |
| GET | `/dashboard` | auth | `stats`, `bugsByStatus`, `bugsByPriority`, `tasksByStatus`, `projectProgress`, `recentActivities` |
| GET | `/health` | public | liveness check used by Render |

## Socket.IO events (server → client)
Connect with `io(API_URL, { auth: { token } })`. Server rooms: `user:<id>`, `project:<id>` (members), `admins`.

`bug:created|updated|deleted` · `task:created|updated|deleted` · `comment:created|deleted` · `project:updated|deleted` · `activity:new` · `notification:new` (only to the recipient).
