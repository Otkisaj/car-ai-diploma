# Monorepo Dockerfile for apps/web (Next.js 16). Build from the repo ROOT:
#   docker build -f apps/web/Dockerfile --target runner -t car-web .

FROM node:22.17.0-alpine AS base
RUN apk add --no-cache libc6-compat
RUN corepack enable

# ---- deps: workspace-зависимости web + @car/shared (+devDeps для сборки) ----
FROM base AS deps
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/eslint-config/package.json ./packages/eslint-config/
RUN pnpm install --frozen-lockfile --filter web...

# ---- builder: собираем @car/shared (tsup), затем Next standalone ----
FROM base AS builder
WORKDIR /app
ARG NEXT_PUBLIC_SERVER_URL=http://localhost:3000
ENV NEXT_PUBLIC_SERVER_URL=$NEXT_PUBLIC_SERVER_URL
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY . .
RUN pnpm --filter @car/shared build && pnpm --filter web build

# ---- runner: лёгкий прод-образ (server.js — самодостаточный, @car/shared вшит в бандл) ----
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Раскладка standalone при outputFileTracingRoot=<repo root>:
#   server.js -> /app/apps/web/server.js, node_modules (hoisted) -> /app/node_modules
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
