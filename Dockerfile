# syntax=docker/dockerfile:1

# Install dependencies only when needed
FROM node:26.15.0-alpine3.24 AS base

FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches/

RUN npm i -g pnpm@11.2.2
RUN pnpm fetch --prod
# RUN pnpm fetch
RUN pnpm i -P --ignore-scripts
# RUN pnpm i --ignore-scripts

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Disable anonymous Next.js telemetry data...
ENV NEXT_TELEMETRY_DISABLED=1

# Expose an optional GitHub SHA build argument.
# This is used to personalise the build.
ARG GIT_SHA
ENV GIT_SHA=${GIT_SHA:-""}

# The base path for the build
ARG BASE_PATH
ENV BASE_PATH=${BASE_PATH}

# Sentry reports from this image only; test and local builds leave the DSN unset and stay silent.
# A DSN is public (it ships in the browser bundle), so it belongs here, not in a secret.
ENV NEXT_PUBLIC_SENTRY_DSN=https://37d3971d8a834f7c95b6148a6171726a@o368956.ingest.sentry.io/6188250

# RUN npm i -g pnpm@11.2.2
# Sentry uploads source maps and creates the release during `next build`, so its token has to be
# here rather than in the runtime configuration the playbook mounts — by then the maps are gone.
# It is mounted for this one command instead of being an ARG or an ENV, neither of which a secret
# belongs in: both are recoverable from the build cache, and an ENV is baked into this stage's
# metadata. The mount exists only while the command runs and is in no layer afterwards.
# The secret is optional, so a build without it still succeeds — it warns and uploads nothing.
RUN --mount=type=secret,id=sentry_auth_token \
  echo "GIT_SHA=${GIT_SHA}" \
  && SENTRY_AUTH_TOKEN="$(cat /run/secrets/sentry_auth_token 2>/dev/null || true)" npm run build

# If using npm comment out above and use below instead
# RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
# Uncomment the following line in case you want to disable telemetry during runtime.
# ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/next.config.mjs ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/.env ./.env

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000

CMD ["node", "server.js"]
