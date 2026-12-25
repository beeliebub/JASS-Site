# Production image. ./setup.sh builds and runs it through docker-compose.yml;
# see docs/DEPLOYMENT.md.

FROM node:24-bookworm-slim AS base
WORKDIR /app
# Neither the build nor the running site reports statistics to Next.js.
ENV NEXT_TELEMETRY_DISABLED=1
# better-sqlite3 (used by the Prisma driver adapter, see lib/prisma.ts) ships
# prebuilt binaries for common glibc platforms, but these build tools are
# kept around as a fallback in case npm has to compile it from source for
# this host's architecture.
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ openssl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json ./
# The cache mount keeps downloaded packages between builds without adding them
# to the image. If the server runs out of memory during this step or the build
# below, the kernel should stop the build, not the Minecraft server running next
# to it. Raising this process's own score makes it the first candidate.
RUN --mount=type=cache,target=/root/.npm echo 1000 > /proc/self/oom_score_adj && npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Regenerates app/generated/prisma (gitignored) from prisma/schema.prisma.
# On the machine this repo was developed on, `npx prisma ...` can hit a
# Node/V8 crash — see CLAUDE.md's "--no-turbofan" workaround. That is a
# local dev-machine issue, not expected inside a fresh Linux container, but
# keep the workaround in mind if this build step ever fails the same way.
RUN npx prisma generate
RUN echo 1000 > /proc/self/oom_score_adj && npm run build

FROM base AS runner
ENV NODE_ENV=production
# The Prisma CLI runs on every container start; without this it would also
# contact Prisma's update server every time.
ENV CHECKPOINT_DISABLE=1
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/app/generated ./app/generated
# The standard icons, and the standard picture for links that are shared.
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/tsconfig.json ./tsconfig.json
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/lib ./lib
# schema.prisma + migrations (needed by `prisma migrate deploy`) and seed.ts
# (which -- like everything under scripts/ -- runs straight from TypeScript
# source via tsx, not a build artifact, hence lib/ above too). The SQLite DB
# file itself is deliberately NOT baked in here -- see the /app/data note below.
COPY --from=build /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=build /app/prisma/migrations ./prisma/migrations
COPY --from=build /app/prisma/seed.ts ./prisma/seed.ts

# The SQLite DB (bind-mounted to /app/data, NOT /app/prisma -- that would
# shadow the schema/migrations copied in above), backups/, and uploads/
# (pictures and resource packs) are bind-mounted from the host via
# docker-compose.yml so data survives image rebuilds/redeploys -- never bake
# the DB file or uploaded files into the image itself.
RUN mkdir -p /app/data /app/backups /app/uploads

EXPOSE 3000
# The entrypoint brings the database up to date and then runs the command, so
# no install, update or restart can skip that step. Next.js is started directly
# rather than through npm, which would not pass on the stop signal.
ENTRYPOINT ["bash", "scripts/container-start.sh"]
CMD ["node", "node_modules/next/dist/bin/next", "start"]
