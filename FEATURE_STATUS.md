# Feature verification

| Feature | Implementation status | Backend connected | Database persistence | Test result | Remaining limitations |
|---|---|---|---|---|---|
| Three primary portals and restricted staff | Implemented | Yes | Sessions, role/hostel/department/demo scope | Browser and API pass | No production provisioning or login throttling |
| Categories, subcategories and correction | Implemented | Yes | Complaint category and department | Laundry browser flow and multilingual unit tests pass | Fallback is keyword based, not full language understanding |
| Department actions and filters | Implemented | Yes | Assignments, state, history | Resolution and cross-department denial pass | UI filtering operates on authorized fetched records |
| Confidential conversation and meetings | Implemented | Yes | Private messages and restricted evidence | Private reply/upload and unauthorized denial pass | Both demo wardens are authorized; no anonymity |
| Outpass and gatepass | Implemented | Yes | Requests, approval, QR token, history | Approval/rejection/checkout/return pass | Camera app opens QR URL; no in-app camera scanner |
| Invalid, expired, revoked passes | Implemented | Yes | Status checked on every action | Invalid/early/expired/revoked/repeated checks pass | Late return can be recorded by gate staff after expiry |
| Shared incidents and one assignment | Implemented | Yes | Shared incident and assignment | Three water complaints pass | Matching is category/floor/time, not semantic root-cause analysis |
| Background monitoring | Implemented | Yes | Scheduled actions and worker lease | Timed/idempotent logic pass | Tests advance clock; full wall-clock restart stress test not performed |
| Completion and student verification | Implemented | Yes | Feedback and reopened history | Resolution/reopening pass | Repeated failures escalate when no untried staff remain |
| Notifications | Implemented | Yes | Read timestamps and linked records | Exercised by workflow/API tests | In-app only; no email/SMS/WhatsApp |
| Evidence uploads | Implemented | Yes | Private SQLite blobs | Upload and access denial pass | 5 MB PDF/PNG/JPEG; signature validation, no malware scanning |
| Warden navigation/map/reports/settings | Implemented | Yes | Authorized records and policy | All sections render, mobile overflow pass | Room change is a private request, not automatic room reassignment |
| AI Command Center | Extended | Yes | Actual execution history | Browser rendering pass | Ten logical roles, not ten independent model agents; some roles remain deterministic |
| Gemini inference | Existing integration preserved and categories extended | Yes | Provider on complaint | Missing-key fallback pass | Live key unavailable; network/rate-limit failure not integration-tested |
| Demo isolation | Implemented by hostel/demo scope | Yes | Partition fields inherited from user | Cross-partition access denial pass | Same SQLite file, not a separate physical database; no demo reset |
| Persistence | Implemented, additive migration | Yes | SQLite WAL | Second-connection persistence pass | No automated full process-restart test |

Safety/privacy detection is deterministic keyword matching and is not a complete multilingual safety classifier. Ordinary model-input anonymization remains limited. Use fictional data until production privacy and security review. No external deployment performed.
