# Database Schema (MongoDB / Mongoose)

```
User ─┬─< Project.members / manager / owner
      ├─< Bug.reporter / assignee        Project ─┬─< Bug ──────< Comment (targetType=bug)
      ├─< Task.createdBy / assignee               ├─< Task ─────< Comment (targetType=task)
      ├─< Comment.author                          └─< Activity
      └─< Notification.user
```

| Model | Key fields | Notes |
|---|---|---|
| **User** | name, email (unique), password (bcrypt hash, `select:false`), role `admin|developer`, title, bio | password stripped from JSON output |
| **Project** | name, description, owner, manager, members[], deadline, status `active|on_hold|completed` | `members` always includes owner+manager → one simple access check. `progress` is computed, not stored. |
| **Bug** | project, title, description, stepsToReproduce, expectedResult, actualResult, priority `low..critical`, status `open|in_progress|resolved|closed`, assignee, reporter, dueDate, history[{field,from,to,by,at}] | text index on title/description; `project` indexed |
| **Task** | project, title, description, status `todo|in_progress|done`, priority, assignee, createdBy, deadline, completion 0–100 | |
| **Comment** | targetType `bug|task`, target (id), project, author, text | polymorphic reference; `project` stored so authorization needs no extra lookup |
| **Notification** | user, message, type, project, entityType, entityId, read | one document per recipient |
| **Activity** | project, actor, action, entityType, entityId, message | append-only project log shown on dashboard / project page |

**Progress formula:** `(tasks done + bugs resolved/closed) / (all tasks + all bugs) × 100`.
