# BALITECH IT Management System — Security Plan (OWASP ASVS Level 2)

## 1. Authentication & Session Management
- **Password Hashing**: `argon2id` via `@node-rs/argon2` (memoryCost: 65536 KiB, timeCost: 3, parallelism: 1).
- **Server-Side Sessions**: Opaque 256-bit random session token hashed (SHA-256) before storage in `user_sessions`.
- **Cookies**: `HttpOnly`, `SameSite=Lax`, `Secure` in production (`NODE_ENV=production`), `__Host-` prefix when served over HTTPS.
- **Session Controls**: Absolute & idle expiration, single-session revocation, "Revoke All Sessions" on password change/deactivation.
- **MFA (TOTP)**: RFC 6238 TOTP (`otpauth` / `otplib`) with encrypted secret (`AES-256-GCM`) and backup recovery codes; required/supported for Administrator roles.
- **Brute-Force & Rate Limiting**: Per-IP and per-username sliding-window rate limiting on `/api/auth/login` and `/api/auth/mfa`, plus failed login counter and temporary account lockout + audit log alert.
- **No Public Registration**: Only `SUPER_ADMIN` can provision user accounts.

## 2. Authorization (RBAC)
- Five core roles: `SUPER_ADMIN`, `IT_ADMIN`, `IT_TECHNICIAN`, `INVENTORY_MANAGER`, `VIEWER_AUDITOR`.
- Every API route and Server Action calls `requirePermission(session, 'resource:action')` on the backend.
- Never rely on UI visibility for authorization.

## 3. Input Validation, Injection & XSS Prevention
- All API payloads and query parameters validated with strict **Zod** schemas.
- **SQL Injection**: Parameterized queries exclusively via Prisma ORM; no unsafe `$queryRawUnsafe`.
- **XSS**: React auto-escaping, strict **Content-Security-Policy (CSP)** headers, no `dangerouslySetInnerHTML` with user content.
- **CSRF**: Origin/Referer verification on state-changing requests + `SameSite=Lax` HTTP-only cookies.

## 4. Sensitive Data & File Security
- **Encryption at Rest**: Software license keys and TOTP secrets encrypted using `AES-256-GCM` with `APP_ENCRYPTION_KEY` from environment secrets.
- **Private File Storage**: Uploaded images, invoices, and attachments stored in `./storage/` (outside `public/`), validated by MIME type, magic bytes, file extension allowlist, and size limit, with randomized UUID filenames (preventing Path Traversal).
- **QR Codes**: Encode only authenticated internal URLs (`/assets/<uuid>`)—never embed employee PII or credentials.
- **Audit Logging**: Append-only `audit_logs` excluding passwords, session tokens, TOTP secrets, and license keys.

## 5. Infrastructure & Transport Security
- **Nginx**: TLS 1.2/1.3, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Docker Network**: PostgreSQL on private internal network only; port `5432` never published to host.
- **Encrypted Backups**: Automated `pg_dump` + `storage/` tarballs encrypted with GPG/OpenSSL AES-256 with 7-daily / 4-weekly / 12-monthly retention.
