# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server with hot reload (tsx --watch)
npm run lint         # Lint with ESLint
npm run lint:fix     # Lint and auto-fix

npx prisma migrate dev --name <name>   # Create and apply a new migration
npx prisma migrate reset               # Reset DB and re-apply all migrations (dev only)
npx prisma generate                    # Regenerate Prisma client after schema changes
```

> Prisma reset requires `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION=<user confirmation text>` when invoked by an AI agent.

## Architecture

This is a **Fastify + TypeScript** REST API using ESM modules (`"type": "module"`). All imports must use `.js` extensions.

### Request flow

```
Route (src/routes/) → UseCase (src/usecases/) → Repository interface (src/repositories/WorkoutPlanRepository.ts) → PrismaRepository impl
```

- **Routes** handle HTTP, auth session validation, and response shaping.
- **UseCases** contain business logic (e.g., deactivating an existing active plan before creating a new one).
- **Repositories** abstract DB access; `WorkoutPlanRepository.ts` defines the interface, `PrismaWorkoutPlanRepository.ts` implements it.

### Key libraries

- **Fastify v5** with `fastify-type-provider-zod` — Zod schemas are used for both runtime validation and OpenAPI generation via `@fastify/swagger` + `@scalar/fastify-api-reference` (served at `/docs`).
- **Prisma v7** with `@prisma/adapter-pg` (native pg driver, not `pg` package). Client is generated into `src/generated/prisma/`.
- **better-auth** — handles all auth at `/api/auth/*`. Session is verified in routes via `auth.api.getSession()`. Auth routes are a pass-through proxy to the better-auth handler.

### Schemas

`src/schemas/index.ts` exports Zod schemas used as both API contracts and TypeScript types. Import `WeekDay` enum from `src/generated/prisma/enums.js` (not from `@prisma/client`).

### Auth

`src/lib/auth.ts` — better-auth instance with email/password enabled and the openAPI plugin (exposes schema at `/api/auth/open-api/generate-schema`).
`src/lib/db.ts` — singleton Prisma client used across routes (separate from the one inside `auth.ts`).

### Database

PostgreSQL. Schema at `prisma/schema.prisma`, migrations at `prisma/migrations/`. Config in `prisma.config.ts` (loads `DATABASE_URL` from `.env`).
