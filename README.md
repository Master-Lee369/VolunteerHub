# VolunteerHub

VolunteerHub connects community volunteers with NGOs and event coordinators. Volunteers can discover drives, save events, apply with their profile, track status updates, and message coordinators. Coordinators can create and manage events, review applicants in a table or Kanban board, send messages, and manage notifications and settings.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, Lucide Icons
- **Backend:** Node.js, Express 4, TypeScript (`tsx` in dev, `esbuild` bundle in production)
- **Database:** MongoDB / MongoDB Atlas via Mongoose
- **Security & Validation:** Zod, bcryptjs, JWT (`HS256`, 7-day expiry), Helmet, scoped CORS, Express Rate Limit

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
3. (Optional) Seed demo accounts, events, applications, notifications, and message threads:
   ```bash
   npm run seed
   ```
4. Start the development server (port 3000):
   ```bash
   npm run dev
   ```
5. Build and run for production:
   ```bash
   npm run build
   npm start
   ```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string (MongoDB Atlas or local MongoDB). |
| `JWT_SECRET` | Recommended | Random secret (16+ chars) used to sign 7-day JWT tokens. Falls back to an ephemeral in-memory secret in dev if unset. |
| `SEED_ON_START` | No | Set to `"true"` to run the idempotent seed script automatically after MongoDB connects on boot. Default: `"false"`. |
| `SEED_DEMO_PASSWORD` | No | Password applied to seeded demo accounts when running the seed script. |
| `APP_URL` | No | Hosted origin URL added to the CORS allowlist alongside `localhost:3000` / `127.0.0.1:3000`. |

## npm Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Express + Vite middleware dev server on port 3000. |
| `npm run build` | Builds the Vite client (`dist/`) and bundles the server (`dist-server/index.js`). |
| `npm start` | Runs the production server from `dist-server/index.js`. |
| `npm run seed` | Runs `server/seed.ts` (idempotent demo data). |
| `npm run lint` | Runs `tsc --noEmit` type-checking across the codebase. |
| `npm run clean` | Removes `dist/`, `dist-server/`, and `server.js`. |

## Folder Structure

```text
client/
  src/
    components/
      applications/   # Apply modal & shared EventApplyButton
      coordinator/    # ApplicantDrawer, image picker, status/reject modals
      layout/         # AppShell, ProtectedRoute, ErrorBoundary, OfflineBanner, SvgFilters
      profile/        # EditProfileDrawer
      ui/             # Navbar, NotificationBell, Modal, Drawer, EventCard, StatusPill, etc.
    context/          # AuthContext (with global 401 handling), ToastContext
    lib/              # api.ts, calendar, coverLibrary, events, imageResize, time
    pages/            # Lazy-loaded route pages (incl. NotFoundPage)
    types/            # Shared TypeScript interfaces
server/
  config/             # env.ts, db.ts
  constants/          # Skills, interests, availability options
  middleware/         # auth.ts (requireAuth, requireRole), errorHandler.ts, rateLimit.ts
  models/             # Mongoose schemas & compound indexes
  routes/             # Express routers mounted under /api/*
  utils/              # eventHelpers.ts, notifications.ts
  validators/         # Zod request & query validation schemas
  index.ts            # Express entry point
  seed.ts             # Idempotent seed script
```

## API Endpoints

All endpoints return JSON and use `{ message }` for errors. Protected endpoints require `Authorization: Bearer <token>`.

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check and database connection status. |
| `GET` | `/api/meta/options` | Public | Skills, interests, and availability lists. |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register a volunteer or coordinator account. |
| `POST` | `/api/auth/login` | Public (rate-limited) | Log in and receive a 7-day Bearer JWT. |
| `GET` | `/api/auth/me` | Authenticated | Get the signed-in user summary. |
| `PATCH` | `/api/auth/me` | Authenticated | Update name (and organisation name for coordinators). |
| `GET` | `/api/profile/me` | Volunteer | Get own volunteer profile and completeness score. |
| `PUT` | `/api/profile/me` | Volunteer | Update volunteer profile (validates image type/size). |
| `GET` | `/api/profile/me/stats` | Volunteer | Application count, accepted count, and hours. |
| `GET` | `/api/events` | Authenticated | Search, filter, sort, and paginate published events. |
| `GET` | `/api/events/recommended` | Volunteer | Events ranked by skill/interest match. |
| `GET` | `/api/events/:id` | Authenticated | Full event details with match & application status. |
| `GET` | `/api/events/:id/similar` | Authenticated | Similar published events. |
| `POST` | `/api/events/:id/save` | Authenticated | Save an event. |
| `DELETE` | `/api/events/:id/save` | Authenticated | Remove a saved event. |
| `POST` | `/api/events/:id/apply` | Volunteer | Submit an application to a published event. |
| `GET` | `/api/saved` | Authenticated | Paginated list of saved published events. |
| `GET` | `/api/applications/mine` | Volunteer | Paginated own applications with status counts & history. |
| `DELETE` | `/api/applications/:id` | Volunteer | Withdraw own Reviewing/Shortlisted application. |
| `GET` | `/api/applications/:id/messages` | Participant | Read messages on an application thread (volunteer or owning coordinator). |
| `POST` | `/api/applications/:id/messages` | Participant (20/min) | Send a message on an application thread. |
| `PATCH` | `/api/applications/:id/messages/read` | Participant | Mark unread incoming messages in a thread as read. |
| `GET` | `/api/messages/mine` | Volunteer | Paginated volunteer message inbox. |
| `GET` | `/api/coordinator/dashboard` | Coordinator | KPIs, 30-day chart, pipeline, attention list, upcoming events. |
| `GET` | `/api/coordinator/events` | Coordinator | Paginated list of own events with applicant counts. |
| `POST` | `/api/coordinator/events` | Coordinator | Create a draft or published event. |
| `GET` | `/api/coordinator/events/:id` | Coordinator (owner) | Fetch an owned event for editing. |
| `PUT` | `/api/coordinator/events/:id` | Coordinator (owner) | Edit an owned event. |
| `PATCH` | `/api/coordinator/events/:id/status` | Coordinator (owner) | Change status (`draft`, `published`, `closed`). |
| `POST` | `/api/coordinator/events/:id/duplicate` | Coordinator (owner) | Duplicate an owned event as a draft. |
| `DELETE` | `/api/coordinator/events/:id` | Coordinator (owner) | Delete an event with no applications (409 otherwise). |
| `GET` | `/api/coordinator/events/:id/applicants` | Coordinator (owner) | Paginated applicants with match %, filters, and sorting. |
| `GET` | `/api/coordinator/applications/:id` | Coordinator (owner) | Detailed applicant profile, answers, history, and notes. |
| `PATCH` | `/api/coordinator/applications/:id/status` | Coordinator (owner) | Update applicant status (optional message). |
| `PATCH` | `/api/coordinator/applications/:id/notes` | Coordinator (owner) | Save private coordinator notes. |
| `POST` | `/api/coordinator/applications/bulk-status` | Coordinator (owner) | Bulk-update statuses for owned applications. |
| `GET` | `/api/coordinator/messages` | Coordinator | Paginated coordinator message inbox. |
| `GET` | `/api/coordinator/organisation` | Coordinator | Fetch own organisation profile. |
| `PUT` | `/api/coordinator/organisation` | Coordinator | Update own organisation profile (logo validated). |
| `GET` | `/api/notifications` | Authenticated | Paginated notifications (`all`, `unread`, `applications`, `events`). |
| `GET` | `/api/notifications/unread-count` | Authenticated | Unread count for the navbar bell. |
| `POST` | `/api/notifications/read-all` | Authenticated | Mark all own notifications as read. |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark one own notification as read. |
| `DELETE` | `/api/notifications/:id` | Authenticated | Delete one own notification. |
| `GET` | `/api/settings/notifications` | Authenticated | Get notification preferences and privacy visibility. |
| `PUT` | `/api/settings/notifications` | Authenticated | Update notification preferences. |
| `PUT` | `/api/settings/privacy` | Volunteer | Update `profileVisibility` (`everyone`, `coordinators`, `applicants_only`). |
| `PUT` | `/api/settings/password` | Authenticated (rate-limited) | Change password after verifying current password. |
| `DELETE` | `/api/settings/account` | Authenticated (rate-limited) | Delete account after verifying password (409 if coordinator has event applications). |

## Demo Accounts

When seeded with `npm run seed` (default password `VolunteerHub2026!`, or your `SEED_DEMO_PASSWORD`):

| Role | Email | Notes |
| --- | --- | --- |
| Volunteer | `priya@volunteerhub.example` | Complete profile, saved events, applications, notifications, and message thread. |
| Coordinator | `arjun@volunteerhub.example` | Green Earth Foundation coordinator with published/draft events and applicants. |
| Coordinator | `meera@volunteerhub.example` | Second coordinator account for verifying data isolation. |
