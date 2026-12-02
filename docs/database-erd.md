# BALITECH IT Management System — Database ERD & Schema Design

## 1. Core Design Principles
- **Internal Primary Keys**: UUID (`@id @default(uuid())`) for all tables.
- **Business Identifiers**: Human-readable unique codes (`BAL-IT-000001`, `BAL-ASSET-000001`, `BAL-EMP-000001`, `BAL-REP-000001`, `BAL-REQ-000001`, `BAL-PUR-000001`, `BAL-ASN-000001`, `BAL-TXN-000001`).
- **Bulk vs. Serialized Assets**:
  - `inventory_items` tracks bulk/grouped stock quantities (`totalQty`, `availableQty`, `assignedQty`, `faultyQty`, `minStockLevel`).
  - `assets` tracks individual serialized physical units linked optionally to an `inventory_item_id`, with unique `assetCode`, `serialNumber`, `macAddress`, `hostname`, QR/barcode data, and assignment/repair history.
- **Immutable Ledgers**:
  - `stock_transactions` and `audit_logs` are append-only records.
- **Integrity**:
  - All quantity changes, assignments, returns, and goods receiving execute inside `prisma.$transaction`.
  - Negative quantities are prevented at both service and database constraint levels.

## 2. Entity-Relationship Overview

### Identity & Access Control
- `users` ──< `user_roles` >── `roles` ──< `role_permissions` >── `permissions`
- `users` ──< `user_sessions` (server-side session tokens, IP, UA, expiry, revokedAt)
- `users` ──< `audit_logs`
- `users` ──< `notifications`

### Organization & Workstations
- `departments` ──< `teams`
- `departments` ──< `employees` (optional `teamId`, `managerId`, `seatId`)
- `locations` ──< `seats` (floor, room, section, seatNumber, status)
- `seats` ─── `employees` (1:1 optional current occupant)
- `seats` ──< `assets` (computer, LCD, headset, keyboard, mouse mapped to seat)

### Inventory & Assets
- `categories` (self-referencing `parentId` for subcategories; defaults: LCD, Laptop, Mini PC, Keyboard, Mouse, Headset, Others)
- `categories` ──< `inventory_items` >── `vendors` (optional preferred vendor) & `locations`
- `inventory_items` ──< `assets`
- `inventory_items` ──< `stock_transactions` >── `stock_locations`

### Assignments & Returns
- `asset_assignments` >── `employees` (and `assignedBy` User, `seatId`)
- `asset_assignment_items` >── `asset_assignments` & (`assets` or `inventory_items`)
- `asset_returns` >── `asset_assignments` & `employees` & `users` (receivedBy)

### Repairs, Maintenance & Support
- `repair_tickets` >── `assets` (or `inventory_items`), `employees` (reporter), `users` (technician), `vendors`
- `maintenance_records` >── `assets`, `users`
- `support_tickets` >── `employees` / `users`
- `ticket_comments` >── `support_tickets`, `users`

### Procurement
- `vendors` ──< `purchase_requests` ──< `purchase_orders` ──< `purchase_order_items`
- Goods receiving links to `purchase_orders` and creates `stock_transactions` (`RECEIVE`) atomically.

### Software, Network, Files & Settings
- `software_products` ──< `software_licenses` (encrypted `licenseKeyEncrypted`) ──< `software_assignments` (>── `employees` / `assets`)
- `network_devices` >── `locations`, `categories`
- `attachments` (polymorphic `entityType`, `entityId`, `storagePath`, `mimeType`, `sizeBytes`)
- `system_settings` (`key`, `value`, `updatedBy`, `updatedAt`)
