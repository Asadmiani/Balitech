# BALITECH Enterprise IT Inventory & Management System

An on-premises, OWASP ASVS Level 2-aligned IT Inventory & Asset Management platform built for **BALITECH** with **Next.js App Router**, **TypeScript**, **PostgreSQL**, **Prisma**, **Tailwind CSS**, and **Docker Compose**.

## Official Logo Placement
Place the official BALITECH logo at:
```
public/assets/balitech-logo.png
```
The `AnimatedBrandLogo` component, login screen, browser favicon, and printable reports/receipts reference `/assets/balitech-logo.png` directly without altering its proportions or colors.

## Quick Start (Local Development)
1. Copy `.env.example` to `.env` and configure `DATABASE_URL`, `APP_ENCRYPTION_KEY`, and `SESSION_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push schema & seed baseline roles/categories/departments/superadmin:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

## Production Deployment (Ubuntu Server LTS + Docker Compose)
1. Place TLS certificates in `docker/nginx/certs/balitech.crt` and `balitech.key`.
2. Configure environment variables (`.env`) with strong random secrets.
3. Build and start containers:
   ```bash
   docker compose up -d --build
   ```
4. Run database migrations & seed inside the app container:
   ```bash
   docker exec balitech_app npx prisma migrate deploy
   ```

## Documentation
- [Architecture](docs/architecture.md)
- [Database ERD](docs/database-erd.md)
- [Security Plan](docs/security-plan.md)
- [Roadmap](docs/roadmap.md)
