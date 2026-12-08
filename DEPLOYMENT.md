# Deployment

## Database

The backend uses Supabase PostgreSQL for normal operation. Set `SUPABASE_DATABASE_URL` to the project's **Session pooler** connection string on the backend. Use the same database for local development and deployment if you expect data created in either place to appear in both. Never commit the URL.

The backend refuses to start without `SUPABASE_DATABASE_URL`. An isolated local SQLite database is available only when `DATABASE_MODE=sqlite` and `NODE_ENV` is not `production`. The health endpoint reports the active database provider at `/api/health`.

Apply PostgreSQL migrations before starting a new deployment:

```bash
cd backend
npm ci
npm run db:migrate:supabase
npm start
```

The Render Blueprint applies migrations during the API build. Existing data was reconciled from the local SQLite database into Supabase in December 2026; the historical backups and migration scripts are retained outside Git in `legacy_archive/`.

## Render

`render.yaml` defines a Node API service and a React static site. Configure these private values in the Render dashboard:

| Service | Variable | Value |
| --- | --- | --- |
| API | `SUPABASE_DATABASE_URL` | Supabase Session pooler PostgreSQL URL |
| API | `TELEGRAM_BOT_TOKEN` | Bot token, only on this API service |
| API | `FRONTEND_URL` | Exact public frontend origin |
| Static site | `REACT_APP_API_URL` | Public API URL ending in `/api` |

The Blueprint generates `JWT_SECRET`. Verify `/api/health` returns `"database":"supabase"` after deploying. Existing Render services must also have `SUPABASE_DATABASE_URL` set in their dashboard environment; changing `render.yaml` locally does not update a running service by itself.

## Telegram

On Render, the API uses `RENDER_EXTERNAL_URL` to register `https://<api-host>/api/telegram/webhook` with Telegram. It does not poll `getUpdates`. The webhook checks Telegram's secret header before processing an update. Do not run a separate polling bot with the same token.

For another HTTPS host, set `TELEGRAM_WEBHOOK_BASE_URL` to that host's origin. Local polling is disabled unless `TELEGRAM_POLLING_ENABLED=true`; use it only when no webhook or other poller owns the token.

Render's free web service sleeps after 15 minutes without inbound traffic. A Telegram update wakes it, so the first bot response can be delayed. Use an always-on plan for consistently quick responses.

## Docker

The Docker image requires `SUPABASE_DATABASE_URL` at runtime and runs migrations before starting the API. `JWT_SECRET`, `TELEGRAM_BOT_TOKEN`, and `FRONTEND_URL` should also be supplied as environment variables for the deployed service.
