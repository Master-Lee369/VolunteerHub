# VolunteerHub

Full-stack Event Volunteer Recruitment and Management platform built with React, Vite, React Router, Tailwind CSS, Express, and MongoDB Atlas (Mongoose).

## Phase 1 Status

Implemented now:
- Project setup with `/client` (React + Vite + Tailwind CSS v4) and `/server` (Express REST API + Mongoose) served on a single port (`3000`).
- Extracted VolunteerHub **Royal Blue & Glass** design tokens (`tailwind.config.ts` and `client/src/styles/theme.css`).
- Reusable UI components in `client/src/components/ui/`: `Navbar`, `Button`, `EventCard`, `StatusPill`, `SkillChip`, `Modal`, `Drawer`, `Tabs`, `Toast`, `EmptyState`, `Avatar`.
- Mongoose models in `server/models/` with indexes and unique constraints: `User`, `VolunteerProfile`, `Organisation`, `Event`, `Application`, `Notification`, `SavedEvent`, `Message`.
- REST API endpoints:
  - `GET /api/health` — reports API status and MongoDB connection state.
  - `POST /api/auth/register` — registers a `volunteer` or `coordinator`, hashes password with bcrypt, provisions initial profile/organisation doc, returns Bearer JWT.
  - `POST /api/auth/login` — verifies email/password and returns Bearer JWT.
  - `GET /api/auth/me` — returns the signed-in user snapshot (`Authorization: Bearer <token>`).
  - `PATCH /api/auth/me` — updates allowed account fields (`name`, `organisationName` for coordinators).
- Frontend pages:
  - `/` — Landing page recreated from the attached `code_5e6cb435.html`.
  - `/signup` — Role chooser (`volunteer` / `coordinator`), then registration form.
  - `/login` — Email + password login form.
  - `/home` — Placeholder Volunteer workspace inside the shared app shell.
  - `/dashboard` — Placeholder Coordinator workspace inside the shared app shell.
- Idempotent seed script (`server/seed.ts`) creating 1 volunteer, 1 coordinator + organisation, and 6 sample published events.

Later phases (2–7) are intentionally not implemented yet.

## Folder Structure

```text
/client
  index.html
  /src
    App.tsx
    index.css
    main.tsx
    /components/layout   # AppShell, ProtectedRoute, SvgFilters
    /components/ui       # Shared reusable UI components
    /context             # AuthContext (in-memory Bearer JWT), ToastContext
    /lib                 # api.ts REST client
    /pages               # Landing, Signup, Login, VolunteerHome, CoordinatorDashboard
    /styles              # theme.css (Tailwind v4 @theme design tokens)
    /types               # Shared TypeScript interfaces
/server
  index.ts               # Express server + Vite middleware (dev) / static dist (prod)
  seed.ts                # MongoDB seed script
  /config                # env.ts, db.ts
  /middleware            # auth.ts, errorHandler.ts, rateLimit.ts
  /models                # Mongoose schemas & indexes
  /routes                # health.ts, auth.ts
  /validators            # Zod schemas
/public/assets/aistudio  # Attached design assets & extracted hero photo
tailwind.config.ts       # Design token reference config
```

## Environment Variables

Configure these variables in your environment (or a local `.env` file copied from `.env.example`):

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes (for DB & auth) | MongoDB Atlas connection string. Never commit secrets. |
| `JWT_SECRET` | Yes (for persistent sessions) | Strong random secret (16+ chars) for signing HS256 JWTs. If omitted in dev, a temporary in-memory CSPRNG secret is generated per server restart. |
| `APP_URL` | Optional | Public origin added to the CORS allowlist (defaults to localhost port `3000`). |
| `PORT` | Optional | Server port (defaults to `3000`). |
| `SEED_DEMO_PASSWORD` | Optional | Password used for the seeded demo accounts. Defaults to `VolunteerHub2026!`. |
| `SEED_ON_START` | Optional | Set to `true` to run the idempotent `seedDatabase()` automatically after MongoDB connects on server startup. Defaults to `false`. |

## Setup & Run

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure secrets**:
   Set `MONGODB_URI` and `JWT_SECRET` in AI Studio Secrets or a local `.env` file.
3. **Seed sample data** (once `MONGODB_URI` is connected):
   Set `SEED_ON_START=true` in AI Studio Secrets (or `.env`) and restart the server to run the idempotent seed automatically on startup, or run it manually from a shell with `MONGODB_URI` set:
   ```bash
   npm run seed
   ```
   Set `SEED_ON_START=false` (or remove it) after seeding if you no longer want it to run on every restart.
   Seeded demo accounts:
   - Volunteer: `priya@volunteerhub.example`
   - Coordinator: `arjun@volunteerhub.example`
   - Password: `SEED_DEMO_PASSWORD` env var (or `VolunteerHub2026!` for local testing)
4. **Run in development** (starts Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```
5. **Production build & start**:
   ```bash
   npm run build
   npm start
   ```

## How to Test Phase 1

1. **Check database health**: Open `/api/health` (or run `curl http://localhost:3000/api/health`).
   - Returns `{ "status": "ok", "database": "connected", "timestamp": "..." }` when `MONGODB_URI` is configured and reachable.
2. **Register a new user**:
   - Visit `/signup`, pick **Volunteer** or **Coordinator**, fill in name, email, and an 8+ character password, then submit.
   - Volunteers are routed to `/home`; coordinators are routed to `/dashboard`.
3. **Log in & log out**:
   - Click **Log out**, visit `/login`, and sign in with your registered account (or a seeded account after running `npm run seed`).
   - Role guards redirect `/dashboard` access by a volunteer back to `/home` and `/home` access by a coordinator back to `/dashboard`.
4. **API smoke test**:
   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"priya@volunteerhub.example","password":"<PASSWORD>"}'
   ```
   Pass the returned `token` as `Authorization: Bearer <token>` to `GET /api/auth/me` or `PATCH /api/auth/me`.

## Security Notes

- Passwords are hashed with `bcryptjs` (12 rounds) and `passwordHash` is excluded from default queries and JSON serialization.
- JWTs are held in React memory (`AuthContext`) rather than `localStorage` or `sessionStorage`, while the API uses standard `Authorization: Bearer <token>` headers for future React Native compatibility. Note: refreshing the browser tab requires signing in again until HttpOnly refresh cookies are introduced if desired in a later phase.
- All auth inputs are validated with Zod (`strict` updates ignore fields like `role`, `_id`, or `passwordHash`).
- `helmet`, scoped CORS, JSON payload limits, and `express-rate-limit` protect the Express API.
