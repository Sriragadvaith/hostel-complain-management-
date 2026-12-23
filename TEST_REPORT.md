# Test & Verification Report

## Executed Checks (All Passed After Final Application Code Edit)

1. **TypeScript Static Typecheck (`npm run typecheck`)**:
   - Result: **Passed** (`0` errors).
2. **Vitest Unit & Service Integration Suite (`npm test`)**:
   - Result: **4 test files passed, 26 tests passed** (`1.07s`).
   - `tests/gemini.test.ts` (4 tests): read-only `routeToDepartment` validation, `503` connection error handling without leaking details, `429` rate-limit classification, invalid JSON schema rejection.
   - `tests/workflow.test.ts` (8 tests): Romanized Telugu classification, missing-key fallback, schema validation, technician dispatch, shared floor incident linking, confidential bypass, idempotent escalation ticks, obsolete job cancellation.
   - `tests/portal.test.ts` (12 tests): end-to-end Laundry/Mess workflows, private roommate isolation (`403` to other roles), Outpass approval/QR/checkout/return, Gatepass rejection, shared water incident coordination, scheduled escalation idempotency, dissatisfaction reopening, hostel/demo partition isolation, second-connection WAL persistence, expired/revoked/invalid/early pass denial, multilingual Hindi/Telugu/English fallback.
   - `tests/demo-reset.test.ts` (2 tests): jury scenarios `B, C, D, E, F, G, H` DB execution and `safeDemoReset` removing only `demo=1` records while preserving `demo=0` records and enforcing authorization.
3. **Production Build (`npm run build`)**:
   - Result: **Passed** (`next build` compiled and pre-rendered all 11 App Router routes with 0 errors).
4. **Live Gemini Verification (`npx tsx scripts/check-gemini.ts`)**:
   - Result: **Passed** (`LIVE GEMINI` on `gemini-3.1-flash-lite`, Telugu fan classification -> `Electrical`, `routeToDepartment` tool execution, and live `administrativeSummary`).
5. **Playwright End-to-End Browser & API Suite (`npx playwright test` in Chrome)**:
   - Result: **8 passed (`1.3m`)**, zero `pageerror`, zero console errors:
     - `tests/e2e/acceptance.spec.ts` (3 tests): API department/private isolation, evidence upload/403 denial, Outpass QR lifecycle, all student/warden/department sidebar views, 390px mobile viewport responsiveness, traditional form persistence.
     - `tests/e2e/app.spec.ts` (2 tests): landing page, Student/Technician/Warden dashboards, Command Center, Demo page, mobile responsiveness, unauthenticated `401` check.
     - `tests/e2e/gemini-live.spec.ts` (1 test): live Telugu Gemini inference -> `LIVE GEMINI` badge on Warden dashboard.
     - `tests/e2e/live-workflow.spec.ts` (2 tests): full interactive UI workflows across Student, Electrical Admin, Warden, Gate Officer, Telugu Gemini preview & auto-routing, confidential case isolation, student resolution confirmation, Outpass & Gatepass approval with QR validation/checkout/return, Jury Demo scenarios `A`–`H`, AI Command Center live timers & brief, and Safe Demo Reset.

## Known Limitations & Incomplete Scope

- **No in-app camera QR scanner**: Gate staff paste or scan a QR URL via the device camera app to open `/gate?token=...`; there is no embedded WebRTC camera decoder.
- **Keyword-based safety detector**: `sensitive(text)` uses deterministic regex patterns across English, Hindi, Telugu, and Romanized Telugu; nuanced euphemisms or unlisted languages may not auto-flag without the student checking Confidential / Personal Concerns.
- **Gemini free-tier RPM ceiling**: Bursting many live AI classifications within 60 seconds can trigger `429` (`RATE LIMITED`), at which point the backend truthfully transitions to `LOCAL FALLBACK` (mitigated with a 2-minute preview cache and 30-second summary cache).
- **Single-host SQLite & in-app notifications**: Demo isolation shares one SQLite WAL database partitioned by `hostel_id` and `demo`; notifications are in-app only (no SMS, email, or WhatsApp delivery).
- **Room change workflow**: Room Change Requests create a confidential human-review thread for the Warden; automatic room-number reassignment in the `users` table is not performed.
