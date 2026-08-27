# TripWise AI 🌍

A full-stack AI-powered travel planning monorepo built with:

| Layer | Tech |
|-------|------|
| Web | Next.js 14 (App Router) + TypeScript + TailwindCSS |
| API | NestJS + TypeScript |
| ML Service | Python FastAPI |
| Shared Types | `@tripwise/types` (TypeScript) |
| DB | PostgreSQL 16 |
| Package Manager | pnpm workspaces |

---

## Prerequisites

| Tool | Version |
|------|--------|
| Node.js | ≥ 20 |
| pnpm | ≥ 9 |
| Python | ≥ 3.12 |
| Docker + Docker Compose | Latest |
| Neon account | [console.neon.tech](https://console.neon.tech) |
| Neon CLI (optional) | `npm install -g neonctl` |

---

## Project Structure

```
tripwise-ai/
├── apps/
│   ├── web/          # Next.js 14 frontend
│   ├── api/          # NestJS backend
│   └── ml-service/   # Python FastAPI ML service
├── packages/
│   └── types/        # Shared TypeScript types
├── docker-compose.yml
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

---

## Getting Started

### 1. Clone & install dependencies

```bash
git clone <repo-url> tripwise-ai
cd tripwise-ai

# Install all JS/TS dependencies across all workspaces
pnpm install
```

### 2. Copy environment variables

```bash
cp .env.example .env
# Fill in your Neon connection strings and Neon Auth JWKS URL (see below)
```

### 3. Run the database migration

```bash
# Option A — Neon SQL Editor (recommended for first run):
# Open console.neon.tech → your project → SQL Editor
# Paste the contents of apps/api/src/db/migrations/001_initial_schema.sql and run.

# Option B — Neon CLI:
neon connection-string --project-id <your-project-id> --branch main \
  | xargs -I{} psql {} -f apps/api/src/db/migrations/001_initial_schema.sql

# Option C — psql with DATABASE_URL from your .env:
psql "$DATABASE_URL" -f apps/api/src/db/migrations/001_initial_schema.sql
```

> After running the migration, run it against your **dev branch** too (see Neon Branch Workflow below).

---

## Running Apps Locally (without Docker)

### Next.js Web (`apps/web`) — Port 3000

```bash
pnpm dev:web
# or
pnpm --filter @tripwise/web dev
```

Visit: [http://localhost:3000](http://localhost:3000)

---

### NestJS API (`apps/api`) — Port 3001

Requires a running Postgres instance. Start it via Docker:

```bash
docker compose up postgres -d
```

Then:

```bash
pnpm dev:api
# or
pnpm --filter @tripwise/api start:dev
```

Visit: [http://localhost:3001](http://localhost:3001)

---

### FastAPI ML Service (`apps/ml-service`) — Port 8000

```bash
cd apps/ml-service

# Create and activate a virtual environment
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run the development server
uvicorn main:app --reload --port 8000
```

Visit: [http://localhost:8000/docs](http://localhost:8000/docs) (Swagger UI)  
Health check: [http://localhost:8000/health](http://localhost:8000/health)

---

## Running Everything with Docker Compose

```bash
# Start all services (API + ML service + Postgres)
docker compose up --build

# Run in background
docker compose up --build -d

# Stop all services
docker compose down

# Stop and remove volumes (resets DB)
docker compose down -v
```

| Service | URL |
|---------|-----|
| NestJS API | http://localhost:3001 |
| FastAPI ML | http://localhost:8000 |
| Postgres | localhost:5432 |

> **Note:** The Next.js web app is not included in docker-compose (run it separately with `pnpm dev:web`).

---

## Workspace Scripts (run from root)

| Command | Description |
|---------|-------------|
| `pnpm dev:web` | Start Next.js in dev mode |
| `pnpm dev:api` | Start NestJS in watch mode |
| `pnpm build` | Build all packages & apps |
| `pnpm lint` | Run ESLint across all TS apps |
| `pnpm format` | Format all files with Prettier |
| `pnpm format:check` | Check formatting without writing |
| `pnpm type-check` | Run `tsc --noEmit` across all TS apps |

---

## Shared TypeScript Types (`packages/types`)

The `@tripwise/types` package is consumed by both `apps/web` and `apps/api` via pnpm workspace linking:

```ts
import type { Trip, Hotel, User } from '@tripwise/types';
```

To rebuild types after editing:

```bash
pnpm --filter @tripwise/types build
```

---

## Linting & Formatting

ESLint and Prettier configs live at the root and are extended by each app:

```bash
# Lint all apps
pnpm lint

# Auto-fix
pnpm --filter @tripwise/web lint --fix
pnpm --filter @tripwise/api lint --fix

# Format
pnpm format
```

---

## Neon Branch Workflow 🌿

Neon supports **instant database branching** — a dev branch is a zero-copy
fork of your production schema and data. Use it to test migrations without
risk.

### First-time setup

```bash
# Install the Neon CLI
npm install -g neonctl

# Authenticate
neon auth

# List your projects
neon projects list
```

### Create the dev branch

```bash
# Create a branch called "dev" forked from "main"
neon branches create \
  --project-id <your-project-id> \
  --name dev \
  --parent main

# Get the connection string for your dev branch
neon connection-string \
  --project-id <your-project-id> \
  --branch dev
# → postgres://user:pass@ep-xxx-dev.us-east-2.aws.neon.tech/tripwise_dev
```

Copy the dev connection string into your local `.env`:

```env
# .env (local only — never commit this file)
DATABASE_URL=postgres://user:pass@ep-xxx-dev.us-east-2.aws.neon.tech/tripwise_dev
NEON_AUTH_JWKS_URL=https://<your-project-ref>.auth.neon.tech/.well-known/jwks.json
```

> The `NEON_AUTH_JWKS_URL` is found in your Neon Console → **Auth** → **Settings**.

### Run the migration on the dev branch

```bash
psql "$DATABASE_URL" -f apps/api/src/db/migrations/001_initial_schema.sql
```

### Day-to-day branch workflow

```
  main branch (production)
  └── dev branch  ←── you work here locally
       └── feature branch (optional, for big schema changes)
```

| Step | Command |
|------|--------|
| Create new migration file | `apps/api/src/db/migrations/00N_description.sql` |
| Apply to dev | `psql "$DATABASE_URL" -f apps/api/src/db/migrations/00N_description.sql` |
| Validate in dev | Run app, test endpoints |
| Reset dev to main state | `neon branches reset --project-id <id> --name dev --parent main` |
| Promote to production | Apply the same SQL to main via Neon SQL Editor or psql with the main `DATABASE_URL` |

### Resetting a branch

If your dev schema gets into a bad state, reset it to match main:

```bash
neon branches reset \
  --project-id <your-project-id> \
  --name dev \
  --parent main

# Re-apply all migrations
for f in apps/api/src/db/migrations/*.sql; do
  psql "$DEV_DATABASE_URL" -f "$f"
done
```

### CI/CD recommendation

- **CI**: spin up a temporary Neon branch per PR, run migrations, run tests, delete branch.
- **Staging**: a long-lived `staging` branch tracking `main` — apply migrations on deploy.
- **Production**: apply migrations manually via the Neon CLI or SQL Editor after staging validation.

---

## Contributing

1. Create a feature branch: `git checkout -b feat/your-feature`
2. Make your changes, ensure `pnpm lint` and `pnpm type-check` pass
3. Open a PR against `main`
