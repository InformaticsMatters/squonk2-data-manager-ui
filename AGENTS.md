# AGENTS.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`data-manager-ui` is a Next.js app.

## Monorepo vs Polyrepo

The app has its own git repository (InformaticsMatters/squonk2-data-manager-ui), usually a submodule inside the `squonk-frontend` pnpm-workspace monorepo — a **separate** repository with a different remote. This may not always be the case. The app can be developed as a standalone repo `squonk2-data-manager-ui` or as a `data-manager-ui` submodule. When it is a submodule, shared code lives in `../../libs/` (`@squonk/*` packages, e.g. `mui-theme`, `sdf-parser`, `eslint-config`).

## Stack

- Next.js 16 using the **Pages Router** (`src/pages/`), not the App Router.
- React 19, Material-UI v9, Emotion (CSS-in-JS, `jsxImportSource: @emotion/react`), TanStack Query/Form/Table.
- Package manager: **pnpm** (Node 26). Run commands from this app directory.
- Auth: better-auth client using keycloak on the front-end
- API clients are generated with Orval and committed as application source under `src/api/data-manager` and `src/api/account-server`. Import their root, tag, and Zod interfaces through `@/api/...`; keep handwritten runtime adapters under `src/api/runtime` outside the replaceable generated trees.

## Commands

- `pnpm dev` — dev server (Turbopack).
- `pnpm build` — production build. Run the separate strict TypeScript and ESLint commands too.
- `pnpm generate:client:data-manager` / `pnpm generate:client:account-server` — regenerate one local OpenAPI client from its ignored input in `openapi/`.
- `pnpm generate:clients` — transactionally regenerate both local OpenAPI clients.
- `pnpm tsc` — typecheck only (`tsc --noEmit`).
- `pnpm lint` / `pnpm format` — ESLint with `--max-warnings=0`. **Any warning fails CI**, so leave the tree warning-free.
- `pnpm test` — Playwright E2E tests and unit tests.

## Testing quirks

- `pnpm test:acceptance` (`tests/acceptance/*.acceptance.ts`) is the ordinary gate: deterministic, needs no external services or credentials. See `docs/testing.md`.
- `playwright.config.ts` runs the pure contract matrices (`tests/contracts/*.node.ts` and the other `*.node.ts` files). `pnpm test` runs the acceptance gate and then these.
- `playwright.config.ts` also runs the component suite (`tests/components/*.spec.ts`) against a story gallery served by a small Vite server, separate from the Next build. Stories are `src/**/*.story.tsx`; see `docs/testing.md`.
- `pnpm test:journey` (`playwright.journey.config.ts`) runs the mutating live user journey against the DLS test deployment — manual and scheduled only, never a merge gate. See `docs/testing.md`.
- `pnpm test:smoke` (`playwright.smoke.config.ts`) runs the live suite — a real Keycloak login/logout (`*.setup.ts`) and public navigation (`tests/navigation.browser.ts`). Those hit **real external APIs** and load `.env.test.local`; the workflow is non-blocking and CI skips it when the APIs are down.

## Setup gotchas

- Copy `.env.local.example` → `.env.local`. Requires Keycloak, better-auth, and API server vars to run.
- Protobuf types in `src/protobuf/gen` are generated from `src/protobuf/proto` via buf (`buf.gen.yaml`) — regenerate after editing `.proto` files.
- Type-safe route types live in `@types/nextjs-routes.d.ts`. Next's Turbopack bundler never runs the `nextjs-routes` webpack plugin, so run `pnpm exec nextjs-routes` after adding or removing a page; CI fails while the file is stale.
- Sentry instrumentation (`src/instrumentation.ts`) is wired automatically.
- apps/data-manager-ui/assets is a git subtree

## Conventions

- **Conventional commits** are required — `semantic-release` drives versioning. Pushes to `dev` cut prerelease tags (`X.Y.Z-dev.N`), `master` cuts stable releases.
- Prettier: double quotes, `printWidth: 100`, trailing commas, 2-space indent. Husky + lint-staged format and lint on commit.
- **Icons** are designed in `src/components/iconConcepts.ts` (one Lucide glyph per concept) and `docs/iconography/iconography.ts` (every function's icons by page). When you add or change something that shows an icon, record it there (each header says how) and run `pnpm docs:iconography`.

## Deployment

- Live Kubernetes deployments run the published Docker image through a **separate** Ansible repository, `InformaticsMatters/squonk2-data-manager-ui-ansible` (role `ui`). `release.yml` pushes the image and then triggers an AWX job template — prereleases to the test and dev deployments, stable releases to production — passing the new version as the image tag.
- That playbook delivers runtime configuration as a ConfigMap mounted over `/app/.env.production`, rather than as container environment variables. It writes deployment-facing names (`BASE_URL`, `BASE_PATH`, `KEYCLOAK_URL`, the API servers, the Keycloak client credentials); the image's committed `.env` derives the names the app actually reads from those, so renaming a variable the app reads means changing the playbook too.
- `NEXT_PUBLIC_*` values are inlined by `next build`, so a running container cannot change them — the image build receives only `GIT_SHA` and `BASE_PATH`.

## Checking external facts

Never state a package's version, stability, API, or existence from memory. Model knowledge of the
JavaScript ecosystem goes stale quickly, and a confident wrong claim — "that package is
experimental", "that API does not exist yet" — steers a design down the wrong branch before anyone
checks. **Web-search the primary source first** (the project's own documentation, changelog, or
release notes), then say what you found. This applies to anything a decision rests on: whether a
feature is experimental, which package supersedes another, what a config option is called, what a
version supports.

The same rule holds for this repository's own facts: read the file rather than recalling it.

## Agent skills

### Issue tracker

Issues for the data-manager-ui live in this app's own repository, `InformaticsMatters/squonk2-data-manager-ui`. `gh` resolves the repository from the working directory, so run every `gh` command from this app directory. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the five canonical engineering-skill labels. See `docs/agents/triage-labels.md`.

### Domain docs

Read `CONTEXT.md` before explaining or changing domain behaviour (projects, subscriptions,
capabilities, refusals). Layout: `docs/agents/domain.md`.

### Playwright CLI

Use the playwright-cli to use the browser

### Sentry

Error reports are triaged with the `sentry` CLI (getsentry/cli), installed and authenticated per developer, not a project dependency. Follow the `sentry-triage` skill.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
