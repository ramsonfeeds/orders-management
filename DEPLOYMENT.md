# Deploy Orders Management

This repository contains a React frontend for Netlify and an Express API for Render. The API uses an external PostgreSQL database; the repository does not contain production data or secrets.

## 1. GitHub

Push the repository's `main` branch to a private GitHub repository. `.env` files, SQLite databases, generated Prisma clients, and build output are ignored by Git.

## 2. Database

Use the existing PostgreSQL database to retain its data. If moving to Neon, migrate the data separately before switching the connection string. The environment variable is currently named `SUPABASE_DATABASE_URL` for compatibility; it accepts a PostgreSQL connection string from Neon as well. Use a direct connection string for Prisma migrations. Do not commit it.

## 3. Render API

Create a Blueprint from this repository. The root `render.yaml` defines the `orders-management-api` web service. Supply these environment variables in Render:

- `SUPABASE_DATABASE_URL`: PostgreSQL connection string.
- `FRONTEND_URL`: the exact Netlify origin, such as `https://your-site.netlify.app` (no trailing slash). Comma-separated origins are supported.
- `TELEGRAM_BOT_TOKEN`: optional; leave empty if Telegram is not used.

The Blueprint generates `JWT_SECRET`, sets `NODE_ENV=production`, runs migrations during build, and checks `/api/health`. Wait for a successful deploy and note the API URL, such as `https://orders-management-api.onrender.com`.

## 4. Netlify frontend

Import this GitHub repository into Netlify. The root `netlify.toml` builds from `frontend`, publishes its `build` directory, and rewrites application routes to `index.html`. Set the Netlify environment variable `REACT_APP_API_URL` to the Render API URL **including `/api`**, for example `https://orders-management-api.onrender.com/api`. Trigger a fresh deploy after setting or changing it, because React embeds this value at build time.

Update Render's `FRONTEND_URL` if Netlify assigns a different domain. Confirm the Netlify login page loads, sign in, and open Orders and Dashboard. The API health URL should return JSON with `ok: true`.
