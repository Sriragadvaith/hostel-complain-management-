# HostelMind AI

From Complaint to Confirmed Resolution.

Run `npm install`, `npm run db:seed`, then `npm run dev`. Open http://127.0.0.1:3000. Production: `npm run build` then `npm run start`. Both runtime commands start the independent worker.

## Fictional demo login

Password: `HostelDemo!2026`

- student@hostelmind.demo
- technician@hostelmind.demo (Electrical)
- technician1@hostelmind.demo (Plumbing)
- technician6@hostelmind.demo (alternate Plumbing)
- technician7@hostelmind.demo (alternate Electrical)
- warden@hostelmind.demo

Demo login requires DEMO_MODE=true. SQLite is stored in data/hostelmind.db. Seeds include 30 students, eight technicians, two wardens and 60 historical complaints.

Set GEMINI_API_KEY in .env.local to enable structured inference. No key was supplied, so live connectivity is unverified. Missing credentials use labelled local fallback. Official SDK reference: https://googleapis.github.io/js-genai/

## Upgrade status

The existing app now includes department portals, confidential threads, private evidence, permission passes with server-validated QR tokens, gate operations, notifications, policy settings and coordinated incident assignment. Existing data is preserved.

See FEATURE_STATUS.md for current implementation status and limitations, DEMO_CREDENTIALS.md for all roles, JURY_DEMO_SCRIPT.md for the walkthrough, and TEST_REPORT.md for executed verification. These supersede the original MVP scope notes. Use fictional data only until production privacy/security review.
