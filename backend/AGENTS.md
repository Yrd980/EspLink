# Backend package rules

This file only describes how to work inside `backend/`.

## Read first

- `../README.md`
- `../AGENTS.md`
- `docs/README.md`
- `../specs/mobile-authing-rn-migration/requirements.md` when touching migration-related backend contracts

## Package scope

- `src/` owns the backend API, services, routes, jobs, and WebSocket logic.
- `admin-frontend/` owns the Web management UI.
- `src/db/` and `db/` own schema and migration material.
- `docs/` owns backend-specific documentation and historical records.

## Backend responsibilities

- Manage `/api/v1` admin routes.
- Manage `/api` EspLink routes for devices and mobile clients.
- Manage `/ws/device`.
- Handle firmware release and OTA decision flows.
- Handle device registration, binding, and online state.
- Handle production PSK verification when enabled.
- Handle multi-tenant LLM provider proxying.

## Commands

```bash
cd backend
bun install
bun run db:generate
bun run dev
```

Admin frontend:

```bash
cd backend/admin-frontend
bun install
bun run dev
```

## Working rules

- Keep backend changes aligned with `backend/docs/README.md` and the package README.
- Do not mix historical deployment notes into current instructions.
- Do not hard-code credentials, PSKs, or environment secrets.
- When changing API contracts, update the relevant specs or backend docs in the same change.
- When editing deployment or OTA behavior, treat the docs in `docs/` as archival unless they are explicitly marked current.
