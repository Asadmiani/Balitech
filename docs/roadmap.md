# BALITECH IT Management System — Development Roadmap

1. **Phase 0 — Inspection**: Verify workspace, environment, and official `public/assets/balitech-logo.png`.
2. **Phase 1 — Architecture & Planning**: System architecture, database ERD, OWASP ASVS L2 security plan, and roadmap.
3. **Phase 2 — Project Initialization**: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide, Recharts, Zod, React Hook Form, Argon2, Vitest.
4. **Phase 3 — PostgreSQL & Prisma**: Complete normalized schema, migrations, and baseline seed (roles, permissions, default categories, initial departments, system settings — no fake inventory).
5. **Phase 4 — Auth & RBAC**: Login, Argon2id, server-side sessions, TOTP MFA, rate limiting, role/permission guards, User Management.
6. **Phase 5 — Branding & Shell**: `AnimatedBrandLogo` component, dark-navy collapsible sidebar (20 nav items), top bar, theme toggle, mobile drawer, login page.
7. **Phase 6 — Main Dashboard**: Real PostgreSQL stats, 7 clickable category cards, 6 status cards, Recharts analytics, alerts, recent activity.
8. **Phase 7 — Inventory & Individual Assets**: Bulk inventory CRUD, table/filters/export, individual serialized assets (`BAL-ASSET-XXXXXX`), QR/barcodes, detail views.
9. **Phase 8 — Faulty & Out-of-Stock**: Dedicated faulty workflow, repair state machine, automatic out-of-stock calculation.
10. **Phase 9 — Employees, Departments & Seats**: Employee directory, resignation return checklist, departments, visual seat/workstation map.
11. **Phase 10 — Asset Assignments & Returns**: Multi-item atomic assignments, duplicate prevention, printable PDF receipt with BALITECH logo, returns.
12. **Phase 11 — Stock Management**: Immutable ledger (receive, issue, return, transfer, adjust, damaged, lost), valuation, low-stock alerts.
13. **Phase 12 — Repairs & IT Support Requests**: Repair tickets, maintenance schedules, internal IT support tickets with comments/attachments.
14. **Phase 13 — Procurement & Vendors**: Vendors, purchase requests, approvals, POs, goods receiving (stock increases only on receipt).
15. **Phase 14 — Software & Network**: Encrypted license keys, license assignments, network devices inventory.
16. **Phase 15 — Reports & Notifications**: 22 reports with PDF/Excel/Print export & BALITECH header, notification center.
17. **Phase 16 — Audit Logging**: Append-only audit viewer with filters & export.
18. **Phase 17–20 — Security Hardening, Testing, Docker & Verification**: CSP/headers, Vitest unit/integration/authz tests, Dockerfile, docker-compose.yml, Nginx, backup/restore scripts, final verification.
