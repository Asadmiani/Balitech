import { PrismaClient, RoleCode } from "@prisma/client";
import argon2 from "argon2";
import { CANONICAL_CATEGORIES } from "../src/lib/category-normalization";

const prisma = new PrismaClient();

const PERMISSIONS = [
  // Dashboard & Global
  { code: "dashboard:view", module: "dashboard", description: "View main dashboard" },
  // Inventory
  { code: "inventory:view", module: "inventory", description: "View inventory items" },
  { code: "inventory:create", module: "inventory", description: "Create inventory items" },
  { code: "inventory:update", module: "inventory", description: "Update inventory items" },
  { code: "inventory:delete", module: "inventory", description: "Archive/delete inventory items" },
  { code: "categories:manage", module: "inventory", description: "Manage categories & subcategories" },
  // Assets
  { code: "assets:view", module: "assets", description: "View individual assets" },
  { code: "assets:create", module: "assets", description: "Register individual assets" },
  { code: "assets:update", module: "assets", description: "Update individual assets" },
  { code: "assets:delete", module: "assets", description: "Retire/delete assets" },
  { code: "assets:move_faulty", module: "assets", description: "Move assets to faulty status" },
  // Assignments
  { code: "assignments:view", module: "assignments", description: "View asset assignments" },
  { code: "assignments:create", module: "assignments", description: "Assign equipment to users/departments" },
  { code: "assignments:return", module: "assignments", description: "Process equipment returns" },
  // Stock
  { code: "stock:view", module: "stock", description: "View stock ledger and levels" },
  { code: "stock:receive", module: "stock", description: "Receive stock" },
  { code: "stock:issue", module: "stock", description: "Issue/transfer/adjust stock" },
  // Repairs & Faulty
  { code: "repairs:view", module: "repairs", description: "View faulty & repair tickets" },
  { code: "repairs:manage", module: "repairs", description: "Manage repairs and maintenance" },
  { code: "repairs:return_stock", module: "repairs", description: "Authorize returning repaired items to stock" },
  // Procurement & Vendors
  { code: "procurement:view", module: "procurement", description: "View procurement & vendors" },
  { code: "procurement:request", module: "procurement", description: "Create purchase requests" },
  { code: "procurement:approve", module: "procurement", description: "Approve purchase requests & POs" },
  { code: "procurement:receive", module: "procurement", description: "Receive goods against POs" },
  // Reports, Audit, Users, Settings
  { code: "reports:view", module: "reports", description: "View reports" },
  { code: "reports:export", module: "reports", description: "Export reports (PDF/Excel)" },
  { code: "audit:view", module: "audit", description: "View audit logs" },
  { code: "users:manage", module: "users", description: "Manage users, roles, and permissions" },
  { code: "settings:manage", module: "settings", description: "Configure system settings" },
];

const ROLE_PERMISSIONS: Record<RoleCode, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((p) => p.code),
  IT_ADMIN: [
    "dashboard:view",
    "inventory:view", "inventory:create", "inventory:update",
    "categories:manage",
    "assets:view", "assets:create", "assets:update", "assets:move_faulty",
    "assignments:view", "assignments:create", "assignments:return",
    "stock:view", "stock:receive", "stock:issue",
    "repairs:view", "repairs:manage", "repairs:return_stock",
    "procurement:view", "procurement:request", "procurement:approve", "procurement:receive",
    "reports:view", "reports:export",
  ],
  IT_TECHNICIAN: [
    "dashboard:view",
    "inventory:view",
    "assets:view", "assets:create", "assets:update", "assets:move_faulty",
    "assignments:view",
    "stock:view",
    "repairs:view", "repairs:manage",
    "reports:view",
  ],
  INVENTORY_MANAGER: [
    "dashboard:view",
    "inventory:view", "inventory:create", "inventory:update",
    "assets:view", "assets:create",
    "assignments:view", "assignments:create", "assignments:return",
    "stock:view", "stock:receive", "stock:issue",
    "repairs:view",
    "procurement:view", "procurement:request", "procurement:receive",
    "reports:view", "reports:export",
  ],
  VIEWER_AUDITOR: [
    "dashboard:view",
    "inventory:view", "assets:view", "assignments:view",
    "stock:view",
    "repairs:view", "procurement:view",
    "reports:view", "audit:view",
  ],
};

// ============================================================
// STANDARDIZED DEDUPLICATED BALITECH EQUIPMENT CATEGORIES
// ============================================================
const BALITECH_CATEGORIES = CANONICAL_CATEGORIES.map((c) => ({
  slug: c.slug,
  name: c.name,
  normalizedName: c.normalizedName,
  iconName: c.iconName,
  sortOrder: c.sortOrder,
  description: c.description,
}));

async function main() {
  console.log("Seeding BALITECH IT Management System baseline data...");

  // 1. Permissions
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  // 2. Roles & RolePermissions
  const roleDefinitions: { code: RoleCode; name: string; description: string }[] = [
    { code: "SUPER_ADMIN",       name: "Super Administrator",  description: "Complete system access" },
    { code: "IT_ADMIN",          name: "IT Administrator",     description: "Manage IT assets, inventory, employees, repairs, and reports" },
    { code: "IT_TECHNICIAN",     name: "IT Technician",        description: "Handle repairs, maintenance, and support requests" },
    { code: "INVENTORY_MANAGER", name: "Inventory Manager",    description: "Manage stock, receiving, issuing, and returns" },
    { code: "VIEWER_AUDITOR",    name: "Viewer / Auditor",     description: "Read-only access to authorized records and audit logs" },
  ];

  for (const r of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: { code: r.code, name: r.name, description: r.description, isSystem: true },
    });

    const permCodes = ROLE_PERMISSIONS[r.code];
    const perms = await prisma.permission.findMany({ where: { code: { in: permCodes } } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
      skipDuplicates: true,
    });
  }

  // 3. 20 BALITECH Categories (upsert — safe to re-run)
  console.log("  Upserting standardized equipment categories...");
  for (const cat of BALITECH_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        normalizedName: cat.normalizedName,
        iconName: cat.iconName,
        sortOrder: cat.sortOrder,
        isDefault: true,
        description: cat.description,
      },
      create: { ...cat, isDefault: true },
    });
  }

  // 4. Stock & Physical Locations
  await prisma.stockLocation.upsert({
    where: { code: "MAIN-IT-STORE" },
    update: {},
    create: { code: "MAIN-IT-STORE", name: "Main IT Storage Room", description: "Primary IT hardware stock room" },
  });
  await prisma.location.upsert({
    where: { name: "Main HQ - IT Store" },
    update: {},
    create: { name: "Main HQ - IT Store", building: "HQ", floor: "1", room: "IT-101" },
  });

  // 6. System Settings
  const defaultSettings = [
    { key: "company_name",             value: "BALITECH",   description: "Organization name" },
    { key: "currency",                  value: "USD",        description: "Default currency code" },
    { key: "timezone",                  value: "UTC",        description: "Default system timezone" },
    { key: "mfa_required_for_admins",  value: "false",      description: "Enforce TOTP MFA for admin roles" },
  ];
  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // 7. Super Admin User
  const adminEmail    = process.env.SEED_ADMIN_EMAIL    || "admin@balitech.local";
  const adminUsername = process.env.SEED_ADMIN_USERNAME || "superadmin";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMe!Balitech2026";

  const passwordHash = await argon2.hash(adminPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  const adminUser = await prisma.user.upsert({
    where: { username: adminUsername },
    update: {},
    create: {
      username: adminUsername,
      email: adminEmail,
      fullName: "BALITECH Super Administrator",
      passwordHash,
      isActive: true,
      mustChangePassword: true,
    },
  });

  const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: superAdminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: superAdminRole.id },
  });

  // 8. Ensure no [SNAPSHOT] sample inventory records exist (all categories start at 0)
  const snapshotItems = await prisma.inventoryItem.findMany({
    where: { name: { contains: "[SNAPSHOT]" } },
    select: { id: true },
  });
  if (snapshotItems.length > 0) {
    const ids = snapshotItems.map((i) => i.id);
    await prisma.stockTransaction.deleteMany({ where: { inventoryItemId: { in: ids } } });
    await prisma.inventoryItem.deleteMany({ where: { id: { in: ids } } });
    console.log(`  Removed ${snapshotItems.length} legacy [SNAPSHOT] records so inventory starts at 0.`);
  }

  console.log("Seed completed successfully (20 categories initialized at 0 inventory).");
  console.log("────────────────────────────────────────────────────────");
  console.log("Login: http://localhost:3000/login");
  console.log("Username: superadmin");
  console.log("Password: ChangeMe!Balitech2026");
  console.log("────────────────────────────────────────────────────────");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
