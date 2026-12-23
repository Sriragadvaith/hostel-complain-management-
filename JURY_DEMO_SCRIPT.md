# Three-Minute Jury Demonstration Script

All actions below run on fictional `campus-1` demonstration accounts against live SQLite persistence, the persistent background monitoring worker, and configured Gemini inference (`gemini-3.1-flash-lite`).

## 0:00–0:25 · Landing & Authentication
- Open [http://localhost:3000](http://localhost:3000) to show the isometric hostel overview and workflow pillars.
- Open `/login`, select the **Warden** portal tab, and choose **Dr. Meera Nair · warden** (`HostelDemo!2026`).
- Open **Jury Demonstration** (`/demo`) or **AI Command Center** (`/command-center`) and verify live provider status (`LIVE GEMINI`) and active background worker lease (`Worker active`).

## 0:25–1:45 · One-Click Jury Scenarios (`A`–`H` on `/demo`)
- **Scenario A (Telugu Laundry Routing)**: Submits Telugu washing machine complaint; Gemini calls read-only `routeToDepartment` -> routes to `Laundry` and assigns `Laundry Specialist`.
- **Scenario B (Shared Incident Intelligence)**: Submits 3 multilingual water complaints on the same block/floor -> linked under one suspected `incident_id` with one coordinated assignment.
- **Scenario C (Failure Recovery)**: Creates an Electrical complaint, executes primary technician rejection, and automatically reassigns to an alternate Electrical technician.
- **Scenario D (Autonomous Escalation)**: Creates an unacknowledged complaint with live `15s / 30s / 45s / 60s` monitoring timers (`T-Xs` countdowns visible in AI Command Center). Use **Advance SLA clock (+65s)** or wait live to observe `reminder -> reassign -> supervisor -> warden` escalation.
- **Scenario E (Confidential Student Welfare)**: Submits a confidential roommate concern -> routes strictly to Warden `HUMAN_REVIEW`; excluded from department queues, AI inference, dispatch, and hostel heatmap.
- **Scenario F (Outpass & QR Verification)**: Student submits Outpass -> Warden approves -> generates opaque 64-char token QR with `DEMO ONLY — NOT VALID FOR REAL HOSTEL EXIT` watermark -> click **Gate validate / checkout / return** or open `/gate?token=...`.
- **Scenario G (Dissatisfaction & Reopening)**: Technician completes a Plumbing repair -> student rejects resolution (`1/5`, unresolved) -> complaint reopens (`reopens=1`) with feedback preserved and alternate Plumbing staff dispatched.
- **Scenario H (Administrative Intelligence)**: Runs `administrativeSummary` via Gemini over non-confidential aggregates and reports recurring rooms/departments.

## 1:45–2:30 · Live AI Command Center (`/command-center`)
- Inspect the 10-role agent network (`Triage`, `Routing`, `Priority`, `Investigation`, `Dispatch`, `Monitoring`, `Escalation`, `Verification`, `Permission Assistance`, `Intelligence`) animating on actual database operations.
- Watch **Live Autonomous Monitoring Timers** (`T-Xs` countdowns), filter the **Activity stream** by agent, and click **Generate live AI brief** or **Verify Gemini connection**.

## 2:30–3:00 · Safe Demo Reset & Student/Department Check
- Click **Reset fictional demo data** on `/demo` to clear only `demo=1` runs and restore the 60 historical baseline complaints without touching any `demo=0` records.
- Sign in as `student@hostelmind.demo` (check **Housekeeping**, **AI Assistant**, **Feedback**, **Outpass**) or `electrical@hostelmind.demo` (Department Admin queue) to verify role isolation.
