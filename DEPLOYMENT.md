# Deployment and data migration

## Local development

The current SQLite file remains available for local use. `DATABASE_PATH` selects that file, defaulting to `backend/database/orders.db`. Both local access and Neon access use Prisma. Set `NEON_DATABASE_URL` only when you want the application to use PostgreSQL.

```bash
cd frontend && npm ci && npm run build
cd ../backend && npm ci && npm start
```

## Move the existing data to Neon

1. Stop writes to the old app and create a consistent SQLite backup. The backup includes pending WAL changes. Keep an offline copy.

   ```bash
   cd backend
   python scripts/backup-sqlite.py database/orders.db database/orders-backup.db
   ```

2. Create a new, empty Neon PostgreSQL database. Set `NEON_DATABASE_URL` to its connection string in your shell or a private `backend/.env.neon.local` file. Never commit the URL. For a private file, set `NEON_ENV_FILE=.env.neon.local` when running the import; set `NEON_DATABASE_URL` in the shell for the Prisma migration command. Run the migration and one-time data import from the backend directory:

   ```bash
   npx prisma migrate deploy --schema prisma/neon.prisma
   node scripts/migrate-sqlite-to-neon.js database/orders-backup.db
   ```

   The import refuses to write into any nonempty application table, copies all 15 tables in one transaction, checks row counts, and resets ID sequences. A failed import rolls back. Do not use `prisma migrate reset` or `prisma db push` on existing data.

3. Start the backend with `NEON_DATABASE_URL` and check `/api/health`, products, orders, stock, and wage before routing users to it. Retain the SQLite backup until the new deployment has been verified.

Existing administrator roles are copied from SQLite. For a fresh database or an administrator password recovery, run `node scripts/set-admin-password.js` locally with `NEON_DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` set privately in the shell. The password must have at least 12 characters. The public API has no unauthenticated password reset endpoint.

## Render

`render.yaml` defines a free Node web service for the API and a static site for React. Supply the following private Blueprint variables:

| Service | Variable | Value |
| --- | --- | --- |
| API | `NEON_DATABASE_URL` | Neon PostgreSQL connection string |
| API | `FRONTEND_URL` | Exact public frontend origin, for example `https://your-site.onrender.com` |
| Static site | `REACT_APP_API_URL` | Public API URL including `/api`, for example `https://your-api.onrender.com/api` |

The Blueprint generates `JWT_SECRET`. It runs `prisma migrate deploy` during the API build because Render free web services do not support a pre-deploy command. Import the existing data into Neon before exposing the service to users. The frontend's React Router paths use a static site rewrite to `/index.html`.

## Docker

The Dockerfile builds the frontend and backend into one service. It defaults to a persistent local SQLite file at `/data/orders.db`; mount `/data` when using that mode. For Neon, set `NEON_DATABASE_URL` and run the Prisma migration/import before starting the container.
