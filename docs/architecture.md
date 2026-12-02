# BALITECH Enterprise IT Inventory & Management System — Architecture

## 1. System Overview
The **BALITECH IT Management System** is a local on-premises enterprise web application built as a **Modular Monolith** using **Next.js App Router + TypeScript**, **PostgreSQL**, and **Prisma ORM**. It is designed for 10–50 concurrent IT administrators, technicians, inventory managers, and auditors, deployed via **Docker Compose** behind an **Nginx** reverse proxy on **Ubuntu Server LTS**.

## 2. Architectural Style: Modular Monolith
- **Presentation Layer (`src/app`, `src/components`)**:
  - Next.js App Router pages (Server Components for initial data fetching & auth checks; Client Components for interactive tables, forms, charts, and modals).
  - UI built with **Tailwind CSS**, **shadcn/ui** primitives, **Lucide React** icons, **Recharts** for analytics, and **React Hook Form + Zod** for form validation.
  - Strictly enforces dark-navy (`#06152B` / `#0B1F3A`) sidebar + clean light (`#F4F7FB` / `#FFFFFF`) or dark mode surfaces.
- **API & Controller Layer (`src/app/api/*`)**:
  - Route Handlers validating every request with Zod schemas, authenticating via server-side HTTP-only session cookies, checking RBAC permissions on the server, and enforcing CSRF/rate-limiting.
- **Domain Modules & Services (`src/modules/*`, `src/services/*`)**:
  - Cohesive business logic separated by domain:
    - `auth`: Argon2id hashing, TOTP MFA, session lifecycle, rate limiting, account lockout.
    - `rbac`: Role & permission resolution, server-side `requirePermission()` guards.
    - `inventory`: Bulk inventory items, categories, stock levels, out-of-stock calculation.
    - `assets`: Individual serialized physical assets (`BAL-ASSET-XXXXXX`), QR/barcodes, specifications.
    - `assignments`: Multi-item assignments, atomic transactions, printable PDF receipts, returns.
    - `employees`: Employee directory, departments, teams, visual seat & workstation mapping.
    - `stock`: Immutable stock transaction ledger (receive, issue, return, transfer, adjust, damaged, lost).
    - `repairs`: Faulty equipment tracking, repair tickets, parts/costs, preventive maintenance.
    - `requests`: Internal IT support tickets, comments, attachments.
    - `procurement`: Vendors, purchase requests, approvals, purchase orders, goods receiving (stock increases only on receipt).
    - `software-network`: Encrypted software license keys, license allocation, network devices (routers, switches, VLANs, IPs).
    - `reports`: PDF/Excel/Print exports with official BALITECH header, filtered by date/category/brand/department/status.
    - `notifications`: In-app alerts for low stock, out-of-stock, warranty/license expiry, pending returns, approvals.
    - `audit`: Append-only audit trail for all sensitive actions and data mutations.
- **Data Access Layer (`prisma/`, `src/lib/prisma.ts`)**:
  - PostgreSQL with Prisma ORM, using `$transaction` for all multi-table mutations (assignments, returns, stock movements, goods receiving).
- **Private Storage (`storage/`)**:
  - Local filesystem storage outside `public/` for asset images, invoices, and ticket attachments, served only through authenticated, permission-checked download endpoints.

## 3. Deployment Topology (On-Premises Ubuntu Server LTS)
```
[Company LAN / VPN]
        │ (HTTPS :443)
        ▼
[Nginx Reverse Proxy Container]
  - TLS termination, HSTS, CSP, rate limiting
  - Proxies to Next.js app:3000
        │ (Private Docker Network)
        ▼
[Next.js App Container]
  - SSR + API Route Handlers
  - Reads/writes local `storage/` volume
        │ (Private Docker Network, :5432 NOT exposed)
        ▼
[PostgreSQL 16 Container]
  - Persistent `pgdata` volume
  - Automated encrypted pg_dump backups
```
