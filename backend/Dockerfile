# syntax=docker/dockerfile:1

FROM node:20-bookworm-slim AS base
WORKDIR /app
ENV NODE_ENV=production

FROM base AS deps
# Install all deps (including dev) to generate Prisma Client deterministically.
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json prisma7.config.ts ./
COPY prisma ./prisma
COPY src ./src
COPY scripts ./scripts
# prisma generate needs a DATABASE_URL value for prisma config loading (no DB connection is made).
RUN DATABASE_URL="postgresql://postgres:postgres@localhost:5432/lie?schema=public" npx prisma generate

FROM base AS runner
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --home /app --shell /usr/sbin/nologin lie

COPY package.json package-lock.json prisma7.config.ts ./
COPY --from=build --chown=lie:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=lie:nodejs /app/prisma ./prisma
COPY --from=build --chown=lie:nodejs /app/src ./src
COPY --from=build --chown=lie:nodejs /app/scripts ./scripts

USER lie
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
