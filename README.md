# BugTrackr — Bug Tracking Client

A QA defect and release-readiness tracker for small teams:
projects → modules → features → bugs, with project roles (RBAC), a
status-workflow Kanban board, My Work and Inbox queues, a ⌘K command
palette, bulk updates, CSV export, Excel import, comments,
activity/history, notifications, trash/restore, dashboard analytics,
light/dark themes and realtime notification updates.

This repository is the **frontend** (React 18 + Vite + Tailwind CSS).
It talks to the BugTracker API server (separate repo), which owns
authentication, authorization and persistence.

## Features

- Email/password auth; new accounts default to the **Developer** account
  role (roles are assigned server-side, never self-selected).
- **Project roles**: owner / admin / QA / developer / viewer.
  Viewers are read-only; only owner/admin/QA can verify or close bugs;
  only the owner can delete a project. The UI prefers the backend's
  `myRole` + `permissions[]` and falls back to a legacy derivation
  (owner, global Admin/QA, member) — see `src/utils/permissions.js`.
  Members, roles and the project audit log are managed in
  **Settings** (`/settings?project=<id>`); members are added by exact
  email with a chosen role (no public user directory).
- **Bug workflow**: Open → Assigned → In Progress → Fixed →
  Ready for Retest → Verified → Closed, plus Resolved and Reopened.
  The legal transitions live in `src/utils/constants.js`
  (`STATUS_TRANSITIONS`) and drive every status select, the Kanban
  board and bulk actions, so illegal moves are never offered.
- Bugs carry priority, **severity** (Critical/Major/Minor/Trivial),
  type, **environment**, **build version**, **due date**, assignee and
  **watchers** (multi-select from project members, with a Watch toggle
  on the bug page), plus steps/expected/actual, tags and image/PDF
  attachments (max 5 files, 10MB each).
- **Corporate shell**: zinc/neutral design tokens, 13px base type,
  compact rows and controls, shared chips/avatars/buttons/inputs/modals
  (`src/components/ui`), light/dark themes, a density preference, a
  collapsible sidebar and a mobile navigation drawer.
- **My Work** (`/my-work`): assigned / reported / watching / due-soon /
  overdue queues. **Inbox** (`/inbox`): notifications grouped by day
  with unread filter, mark-read / mark-all-read and click-through.
  The sidebar shows the unread count.
- **⌘K / Ctrl+K command palette**: search bugs by ID or title and
  projects, or jump to New Bug / Dashboard / My Work / Inbox /
  Projects / Trash / Settings, with full keyboard navigation.
- **Bug table**: URL-synced filters (status, priority, severity,
  environment, type, assignee, due window, module, feature, search,
  sort — links are shareable and back/forward works), built-in and
  localStorage **saved views**, row selection with a **bulk action bar**
  (status/priority/severity/assignee/environment/due/build, with
  per-bug partial-failure reporting), **CSV export** of the filtered
  set, and inline status/priority editing limited to legal moves.
- **Kanban by status** (all nine columns, horizontally scrollable):
  drag-and-drop, keyboard dragging and a per-card status menu.
  Illegal drops are rejected with feedback and revert; compact cards
  show severity, priority, assignee and due date.
- Excel bulk import into the project you are viewing, with template
  download and per-row error reporting.
- Comments, activity log and field history per bug; soft-delete trash
  with restore.
- Dashboard analytics (priority/type/status charts, bugs over time,
  top reporters) filterable by project/module/feature.
- Accessible UI: labelled forms with inline errors, focus-managed
  dialogs (Escape, focus trap, focus return), keyboard-operable
  table/Kanban/palette, visible focus rings, `aria-live` move
  announcements, reduced-motion support.

## Getting started

Prerequisites: Node.js 18+ and the API server running (default
`http://localhost:5001`).

```bash
npm install
cp .env.example .env   # adjust VITE_API_URL if needed
npm run dev            # http://localhost:5173
```

In development, if `VITE_API_URL` is unset, Vite proxies `/api` and
`/uploads` to `http://localhost:5001` (see `vite.config.js`).

## Environment variables

| Variable       | Meaning                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `VITE_API_URL` | API **origin without `/api`**, e.g. `http://localhost:5001`. The app appends `/api` for REST calls and uses the origin for Socket.IO. A trailing slash or trailing `/api` is tolerated and normalized. Required in production builds. |

See `.env.example`.

## Scripts

```bash
npm run dev      # start the Vite dev server
npm run build    # production build into dist/
npm run preview  # preview the production build locally
```

## API contract notes

- Errors use `{ success: false, message: "..." }`; the UI surfaces
  `message` inline/toasts.
- `POST /api/auth/register` ignores any `role`; password minimum is
  8 characters; emails are normalized (trim + lowercase) client-side.
- Project list/detail include `myRole` and `permissions[]`.
  `GET /api/projects/:id/members` returns
  `{ success, myRole, permissions, members: [{ user, role, isOwner, joinedAt }] }`;
  `POST /api/projects/:id/members` accepts `{ userId | email, role }`;
  `PATCH`/`DELETE /api/projects/:id/members/:userId` change role /
  remove. `GET /api/projects/:id/audit?limit=&page=` returns
  `{ success, events, total, page, limit }` (owner/admin only).
  If the members endpoint is unavailable (403/404), member pickers
  fall back to `GET /api/auth/users?projectId=<id>`.
- `PATCH /api/bugs/bulk` with `{ ids, updates }` returns
  `{ success, updated, failed: [{ id, message }] }`; failures stay
  selected in the table and are listed with their messages.
  `GET /api/bugs/export?...` returns a CSV blob honouring the same
  filters as `GET /api/bugs` (the filename is taken from
  `Content-Disposition` when present).
- Bug create sends multipart form data; `watchers` is repeated once
  per watcher id. Bug update sends JSON, including `watchers` as an
  array of user ids and `dueDate`/`environment`/`assignedTo` as
  `null` to clear them.
- `GET /api/auth/users?search=<exact email>` returns only an exact
  email match (used to add members). No parameters returns an empty
  list — the client never preloads all users.
- Socket.IO connects with `auth: { token }`; the server derives the
  user's room from the verified token and emits `notification`
  events. The client never sends a user id to join a room.
- Screenshot URLs may be relative signed paths (`/api/uploads/...`),
  legacy `/uploads/...`, or absolute `https://` URLs. The client only
  renders those forms and resolves relative paths against the API
  origin; anything else is shown as unavailable.
- Excel import sends multipart `file` + `projectId`; a "Project Name"
  column is not required.

## Project structure

```
src/
  api/          axios instance (URL normalization, 401 handling) + endpoints
  components/   FilterBar, CommandPalette, BugMetaFields, modals,
                layout (sidebar/navbar), ui/ primitives
  context/      Auth, Socket, Theme (+density), Filters (+URL sync helpers)
  hooks/        useModalA11y (dialog focus management)
  pages/        Login, Register, Dashboard, MyWork, Inbox, Settings,
                Projects, ProjectDetail, BugTable, KanbanBoard,
                BugDetail, NewBug, EditBug, Profile, Trash
  utils/        constants (enums, workflow, colours), permissions
                (RBAC matrix), members loader, formatting helpers
```

Permission gating in `src/utils/permissions.js` mirrors the server
rules (project update owner/admin; delete owner; members owner/admin;
module/feature write non-viewer, delete owner/admin; bug write
non-viewer, delete owner/admin/reporter; audit owner/admin; export
non-viewer) so users are not offered actions that will fail — the
server remains the security boundary.

## Known limitations

- The JWT is stored in `localStorage`; an httpOnly-cookie session
  would be stronger and needs backend support.
- My Work derives its queues client-side from up to 500 accessible
  bugs; very large workspaces would want server-side queue filters.
- Saved table views are per-browser (localStorage), not shared with
  the team.
- No automated tests yet; verify changes with `npm run build` and a
  manual pass (keyboard-only navigation, mobile width, dark mode).
