# BugTrackr — Bug Tracking Client

A Notion + Jira style bug tracker for small teams: projects → modules →
features → bugs, with a priority Kanban board, Excel import, comments,
activity/history, notifications, trash/restore, dashboard analytics,
light/dark themes and realtime notification updates.

This repository is the **frontend** (React 18 + Vite + Tailwind CSS).
It talks to the BugTracker API server (separate repo), which owns
authentication, authorization and persistence.

## Features

- Email/password auth; new accounts default to the **Developer** role
  (roles are assigned server-side, never self-selected at registration).
- Projects with owner/member roles; members are added by exact email
  lookup (no public user directory).
- Modules and features per project; bugs with priority, status, type,
  tags, assignee (scoped to project members), steps/expected/actual,
  and image/PDF attachments (max 5 files, 10MB each).
- Bug table with sortable columns and inline priority/status selects;
  Kanban board by priority with drag-and-drop, keyboard dragging and a
  per-card priority menu.
- Excel bulk import into the project you are viewing (no need to type
  an exact project name in the spreadsheet), with template download
  and per-row error reporting.
- Comments, activity log and field history per bug; soft-delete trash
  with restore.
- Notifications with unread badge, mark-read and deep links; live
  updates over Socket.IO using an authenticated handshake.
- Dashboard analytics (priority/type/status charts, bugs over time,
  top reporters) filterable by project/module/feature.
- Accessible UI: labelled forms with inline errors, focus-managed
  dialogs (Escape, focus trap, focus return), keyboard-operable
  table/Kanban, visible focus rings, mobile navigation drawer,
  light/dark theme following your stored choice or OS preference.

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
- `GET /api/auth/users?projectId=<id>` returns the project owner and
  members (used for assignee pickers).
  `GET /api/auth/users?search=<exact email>` returns only an exact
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
  components/   FilterBar, modals, layout (sidebar/navbar)
  context/      Auth, Socket, Theme, Filters
  hooks/        useModalA11y (dialog focus management)
  pages/        Login, Register, Dashboard, Projects, ProjectDetail,
                BugTable, KanbanBoard, BugDetail, NewBug, EditBug,
                Profile, Trash
  utils/        formatting helpers, permission gating, upload validation
```

Permission gating in `src/utils/permissions.js` mirrors the server
rules (owner/Admin manage projects and delete; reporter/owner/Admin
edit and trash bugs; reporter/assignee/members change status) so
users are not offered actions that will fail — the server remains the
security boundary.

## Known limitations

- The JWT is stored in `localStorage`; an httpOnly-cookie session
  would be stronger and needs backend support.
- No automated tests yet; verify changes with `npm run build` and a
  manual pass (keyboard-only navigation, mobile width, dark mode).
