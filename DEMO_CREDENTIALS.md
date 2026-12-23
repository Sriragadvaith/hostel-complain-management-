# Fictional Demonstration Credentials

All demo accounts belong to fictional `campus-1` (`demo=1`), require `DEMO_MODE=true` in `.env.local`, and use the local demonstration password:

**Password:** `HostelDemo!2026`

The `/login` page includes portal tabs (**Student**, **Department admin**, **Warden**), a role-filtered demo account selector, and a one-click **Use demo password** helper.

| Portal / Role | Email | Scope / Department |
| :--- | :--- | :--- |
| Student | `student@hostelmind.demo` | Aarav Sharma · Block A / Room 201 |
| Warden | `warden@hostelmind.demo` | Dr. Meera Nair · Full campus-1 oversight + Confidential Inbox |
| Deputy Warden | `warden1@hostelmind.demo` | Deputy Warden · campus-1 oversight |
| Laundry Admin | `laundry@hostelmind.demo` | Laundry Department |
| Mess Admin | `mess@hostelmind.demo` | Mess Department |
| Electrical Admin | `electrical@hostelmind.demo` | Electrical Department |
| Plumbing Admin | `plumbing@hostelmind.demo` | Plumbing Department |
| Housekeeping Admin | `housekeeping@hostelmind.demo` | Housekeeping Department |
| IT Admin | `it@hostelmind.demo` | IT Department |
| Infrastructure Admin | `infrastructure@hostelmind.demo` | Infrastructure Department |
| Sanitation Admin | `sanitation@hostelmind.demo` | Sanitation Department |
| Electrical Technician | `technician@hostelmind.demo` | Ravi Kumar · Electrical (`technician7@hostelmind.demo` alternate: Rohan Shah) |
| Plumbing Technician | `technician1@hostelmind.demo` | Sana Ali · Plumbing (`technician6@hostelmind.demo` alternate: Priya Rao) |
| Laundry Technician | `laundry.staff@hostelmind.demo` | Laundry Specialist · Laundry |
| Gate Officer | `gate@hostelmind.demo` | Gate Officer · Restricted QR pass verification only |

Numbered student (`student1@hostelmind.demo`–`student29@hostelmind.demo`) and technician (`technician2@hostelmind.demo`–`technician7@hostelmind.demo`) demo accounts are also seeded in SQLite. Never use demo accounts or `DEMO ONLY` passes for real hostel exits.
