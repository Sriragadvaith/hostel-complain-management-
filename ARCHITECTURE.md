# HostelMind AI — System Architecture

## Overview
HostelMind AI is a Next.js App Router + TypeScript + SQLite (WAL) application backed by a separate persistent Node.js background monitoring worker (`src/workers/scheduler.ts`) and optional Google Gemini structured inference (`@google/genai`).

## Core Modules
- **`src/database/connection.ts`**: Initializes SQLite in WAL mode with `foreign_keys = ON`, `busy_timeout = 10000`, and an automatic `BEGIN IMMEDIATE` transaction wrapper with `SQLITE_BUSY` retry handling for safe concurrent access between Next.js API routes and the background worker. Seeds 30 demo students, 8 department admins, 11 technicians, 2 wardens, 1 gate officer, and 60 baseline historical records under `hostel_id='campus-1', demo=1`.
- **`src/services/gemini.ts`**: Integrates `@google/genai` (`gemini-3.1-flash-lite` by default) using a read-only `routeToDepartment` function-calling lookup and Zod-validated structured JSON output (`liveSchema`). Masks emails and long numeric IDs before sending complaint descriptions, tracks real provider health in `ai_provider_health`, caches repeated summary queries briefly, and truthfully falls back to `LOCAL FALLBACK`, `RATE LIMITED`, or `CONNECTION ERROR` on missing keys or upstream failures.
- **`src/agents/orchestrator.ts`**: Coordinates `Triage`, `Routing`, `Priority`, `Investigation`, `Dispatch`, `Monitoring`, and `Escalation`:
  - Deterministic `sensitive(text)` check routes interpersonal/safety/harassment concerns straight to Warden `HUMAN_REVIEW` without touching Gemini or dispatch.
  - Physical P1 hazards (sparks, smoke, exposed wiring, food contamination) route to the responsible department with immediate Warden alerts.
  - Shared Incident Intelligence groups active non-confidential complaints matching category, block, floor, and 24-hour window under a suspected `incident_id` with coordinated technician assignment.
  - Durable `scheduled_actions` (`15s / 30s / 45s / 60s` in demo mode; configurable via `settings` in normal mode) drive `tick()`.
- **`src/services/portal.ts`**: Enforces server-side RBAC (`scope`, `complaint`, `passAccess`), complaint state transitions (`accept`, `assign`, `reject`, `start`, `progress`, `information`, `complete`, `escalate`, `verify`, `priority`, `deadline`), Outpass/Gatepass lifecycle (`submitPass`, `passAction`, `passTick`), and records `Permission Assistance` operations in `agent_events`.
- **`src/services/demo.ts`**: Executes the 8 real jury scenarios (`A`–`H`), `advanceMonitoringClock`, and `safeDemoReset` (strictly deleting `demo=1` records while preserving `demo=0` records).
- **`src/app/api/[...path]/route.ts`**: Cookie-backed scrypt session auth (`HttpOnly`, `SameSite=Strict`), CSRF origin verification on mutations, restricted evidence blob downloads (`X-Content-Type-Options: nosniff`), QR PNG generation (`qrcode`), and state polling endpoints.
- **`src/components/portal.tsx` & `src/components/dashboard.tsx`**: Role-scoped portals (`/student`, `/department`, `/technician`, `/warden`, `/gate`), interactive Hostel Digital Twin, Live AI Command Center (`/command-center`) with 10-role animated graph + live 1s countdown timers + worker lease badge, and `/demo` jury suite.
- **`src/workers/scheduler.ts`**: Independent background process running `tick()` and `passTick()` every 1 second under a 10-second SQLite `worker_lock` lease.

## Security & Authorization Boundaries
- Authentication is verified server-side on every API route via SHA-256 hashed session tokens in SQLite.
- Confidential complaints (`confidential=1`) are visible only to the reporting student and authorized Wardens in the same `hostel_id` and `demo` partition; Department Admins (`403`), Technicians (`403`), public heatmaps, shared incidents, and Gemini calls never receive them.
- Pass approval/rejection/revocation belongs exclusively to Wardens; Gate staff validate opaque 64-character random hex tokens server-side (`APPROVED` / `CHECKED_OUT` within valid timestamps, single checkout, demo watermark).
