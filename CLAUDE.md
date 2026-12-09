# Claude Code

Turborepo monorepo (pnpm). Workspaces:

- `apps/web` — Next.js 16 frontend (TanStack Query, AI SDK chat). Talks to the API via server
  actions (BFF): action bodies `fetch` the Nest API, forwarding the JWT from the httpOnly
  `auth-token` cookie as `Bearer`.
- `apps/api` — Nest.js API (layered controller→service→repository, DI, no ORM — raw `pg`).
  Auth (JWT + email verify/reset via nodemailer/Ethereal), cars search, chats/messages.
- `packages/shared` — `@car/shared`: zod schemas/DTOs (single source of truth), consumed by both
  api and web. Built with tsup (dual ESM/CJS).

Common commands (run from repo root):

- `pnpm dev` — run all workspaces via turbo
- `pnpm --filter @car/shared build` — build the shared package (needed before api/web build or dev)
- `pnpm --filter api dev` — run the API (needs a Postgres; reads `apps/api/.env`)
- `pnpm --filter web dev` — run the web app (set `API_URL` to the API origin)
- `pnpm seed` — seed mock cars + admin via the API (`pnpm --filter api seed:dev`). `SEED_FRESH=true`
  (default) wipes + reseeds; `SEED_FRESH=false` seeds only if empty. Override count with `SEED_COUNT=N`.
- `docker compose up --build` — full stack: postgres → api-seed (one-shot) → api → web

The DB schema is created from raw idempotent DDL on API startup (`apps/api/src/database/schema.sql.ts`)
— no migrations/ORM.
