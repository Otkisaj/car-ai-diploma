# Monorepo Dockerfile for apps/api (Nest.js). Build from the repo ROOT:
#   docker build -f apps/api/Dockerfile --target runner -t car-api .

FROM node:22.17.0-alpine AS base
RUN apk add --no-cache libc6-compat
RUN corepack enable

# ---- deps: workspace-зависимости api + @car/shared (+devDeps для сборки) ----
FROM base AS deps
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
COPY packages/eslint-config/package.json ./packages/eslint-config/
RUN pnpm install --frozen-lockfile --filter api...

# ---- builder: собираем @car/shared (tsup), затем Nest (tsc → dist) ----
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY . .
RUN pnpm --filter @car/shared build && pnpm --filter api build

# ---- runner: dist + node_modules (Nest не бандлит — нужны зависимости в рантайме) ----
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/
EXPOSE 3001
CMD ["node", "apps/api/dist/main.js"]

# ---- seeder: тот же образ, но команда — сид (one-shot контейнер) ----
FROM runner AS seeder
CMD ["node", "apps/api/dist/seed/seed.js"]
