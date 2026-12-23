# Security

Local fictional-data demonstration only. Passwords use salted scrypt. Random session tokens are hashed in SQLite, stored in HTTP-only SameSite Strict cookies and expire after one day. Cookies use Secure on HTTPS. Mutations check supplied Origin headers.

Students see owned complaints; technicians see assigned non-confidential cases. Both fictional wardens are designated reviewers. Administrative reads are audited. Confidential reports bypass inference and dispatch and are excluded from general activity streams and heatmaps.

Keyword safety detection can miss languages and euphemisms. Model input filtering removes emails and long numeric identifiers but cannot remove all identities. Do not enter real personal information. Production deployment needs robust privacy filtering, rate limiting, account provisioning, granular reviewer grants and security review. No emergency service integration exists.

Secrets, SQLite files and logs are excluded from Git. Never publish .env.local or data/.
