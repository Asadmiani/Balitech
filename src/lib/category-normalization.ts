import type { Category, PrismaClient } from "@prisma/client";

export interface CanonicalCategorySpec {
  slug: string;
  name: string;
  normalizedName: string;
  iconName: string;
  sortOrder: number;
  description: string;
  aliases: string[];
}

export const CANONICAL_CATEGORIES: CanonicalCategorySpec[] = [
  {
    slug: "laptops",
    name: "Laptops",
    normalizedName: "laptops",
    iconName: "Laptop",
    sortOrder: 1,
    description: "Business and professional laptops",
    aliases: ["laptop", "laptops", "notebook", "notebooks"],
  },
  {
    slug: "desktop-pcs",
    name: "Desktop PCs",
    normalizedName: "desktop pcs",
    iconName: "Monitor",
    sortOrder: 2,
    description: "Desktop computer towers and workstations",
    aliases: ["desktop pc", "desktop pcs", "desktop", "desktops", "workstation", "workstations"],
  },
  {
    slug: "mini-pcs",
    name: "Mini PCs",
    normalizedName: "mini pcs",
    iconName: "Cpu",
    sortOrder: 3,
    description: "Compact desktop mini PCs",
    aliases: ["mini pc", "mini pcs", "mini-pc", "minipc"],
  },
  {
    slug: "monitors",
    name: "Monitors (LCD/LED)",
    normalizedName: "monitors (lcd/led)",
    iconName: "Monitor",
    sortOrder: 4,
    description: "Desktop LCD and LED monitors",
    aliases: [
      "lcd",
      "led",
      "monitor",
      "monitors",
      "monitors (lcd/led)",
      "lcd/led",
      "lcd monitor",
      "led monitor",
      "display",
      "displays",
    ],
  },
  {
    slug: "keyboards",
    name: "Keyboards",
    normalizedName: "keyboards",
    iconName: "Keyboard",
    sortOrder: 5,
    description: "Full-size wired and wireless keyboards",
    aliases: ["keyboard", "keyboards"],
  },
  {
    slug: "mice",
    name: "Mice",
    normalizedName: "mice",
    iconName: "Mouse",
    sortOrder: 6,
    description: "Computer mice — wired and wireless",
    aliases: ["mouse", "mice", "mouses"],
  },
  {
    slug: "headsets",
    name: "Headsets",
    normalizedName: "headsets",
    iconName: "Headphones",
    sortOrder: 7,
    description: "Call center noise-cancelling headsets and headphones",
    aliases: ["headset", "headsets", "headphone", "headphones"],
  },
  {
    slug: "biometric-machines",
    name: "Biometric Machines",
    normalizedName: "biometric machines",
    iconName: "Fingerprint",
    sortOrder: 8,
    description: "Face recognition and fingerprint biometric attendance terminals",
    aliases: [
      "biometric",
      "biometrics",
      "biometric machine",
      "biometric machines",
      "face biometric",
      "face biometric machine",
      "face biometric machines",
      "fingerprint machine",
    ],
  },
  {
    slug: "chargers",
    name: "Chargers",
    normalizedName: "chargers",
    iconName: "BatteryCharging",
    sortOrder: 9,
    description: "Laptop and device power adapters",
    aliases: ["charger", "chargers", "power adapter", "power adapters"],
  },
  {
    slug: "display-cables",
    name: "Display Cables",
    normalizedName: "display cables",
    iconName: "Cable",
    sortOrder: 10,
    description: "DisplayPort and monitor connection cables",
    aliases: ["display cable", "display cables", "displayport cable", "displayport cables", "dp cable"],
  },
  {
    slug: "vga-cables",
    name: "VGA Cables",
    normalizedName: "vga cables",
    iconName: "Cable",
    sortOrder: 11,
    description: "VGA connector cables",
    aliases: ["vga", "vga cable", "vga cables"],
  },
  {
    slug: "hdmi-cables",
    name: "HDMI Cables",
    normalizedName: "hdmi cables",
    iconName: "Cable",
    sortOrder: 12,
    description: "HDMI audio/video cables",
    aliases: ["hdmi", "hdmi cable", "hdmi cables"],
  },
  {
    slug: "routers",
    name: "Routers",
    normalizedName: "routers",
    iconName: "Wifi",
    sortOrder: 13,
    description: "Wireless and wired routers",
    aliases: ["router", "routers"],
  },
  {
    slug: "switches",
    name: "Switches",
    normalizedName: "switches",
    iconName: "Network",
    sortOrder: 14,
    description: "Ethernet managed and unmanaged network switches",
    aliases: ["switch", "switches", "network switch", "network switches"],
  },
  {
    slug: "access-points",
    name: "Access Points",
    normalizedName: "access points",
    iconName: "Wifi",
    sortOrder: 15,
    description: "Wireless ceiling and wall access points",
    aliases: ["access point", "access points", "ap", "wifi access point"],
  },
  {
    slug: "poe",
    name: "POE",
    normalizedName: "poe",
    iconName: "Zap",
    sortOrder: 16,
    description: "Power over Ethernet injectors and switches",
    aliases: ["poe", "poe injector", "poe injectors"],
  },
  {
    slug: "network-equipment",
    name: "Network Equipment",
    normalizedName: "network equipment",
    iconName: "Network",
    sortOrder: 17,
    description: "Firewalls, UPS, racks, and general network gear",
    aliases: ["network equipment", "networking", "network gear"],
  },
  {
    slug: "printers",
    name: "Printers",
    normalizedName: "printers",
    iconName: "Printer",
    sortOrder: 18,
    description: "Office laser and inkjet printers",
    aliases: ["printer", "printers", "scanner", "scanners"],
  },
  {
    slug: "projectors",
    name: "Projectors",
    normalizedName: "projectors",
    iconName: "Projector",
    sortOrder: 19,
    description: "Office and conference projectors",
    aliases: ["projector", "projectors"],
  },
  {
    slug: "servers",
    name: "Servers",
    normalizedName: "servers",
    iconName: "Server",
    sortOrder: 20,
    description: "Enterprise rack and tower servers",
    aliases: ["server", "servers"],
  },
  {
    slug: "others",
    name: "Others",
    normalizedName: "others",
    iconName: "Package",
    sortOrder: 21,
    description: "Other IT equipment and accessories",
    aliases: ["other", "others", "misc", "miscellaneous"],
  },
];

export function normalizeCategoryKey(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

export function slugifyCategory(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const ALIAS_TO_CANONICAL = new Map<string, CanonicalCategorySpec>();
for (const spec of CANONICAL_CATEGORIES) {
  ALIAS_TO_CANONICAL.set(normalizeCategoryKey(spec.name), spec);
  ALIAS_TO_CANONICAL.set(spec.slug.toLowerCase(), spec);
  for (const alias of spec.aliases) {
    ALIAS_TO_CANONICAL.set(normalizeCategoryKey(alias), spec);
    ALIAS_TO_CANONICAL.set(slugifyCategory(alias), spec);
  }
}

export function resolveCanonicalCategorySpec(raw: string): CanonicalCategorySpec | null {
  const key = normalizeCategoryKey(raw);
  const slugKey = slugifyCategory(raw);
  return ALIAS_TO_CANONICAL.get(key) || ALIAS_TO_CANONICAL.get(slugKey) || null;
}

/**
 * Normalizes a category display name:
 * 1. Resolves known aliases & singular/plural canonical categories (e.g. "laptop" -> "Laptops", "LCD" -> "Monitors (LCD/LED)").
 * 2. Otherwise trims & collapses internal whitespace while keeping readable casing.
 */
export function normalizeCategoryDisplayName(raw: string): string {
  const spec = resolveCanonicalCategorySpec(raw);
  if (spec) return spec.name;
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Generates normalized singular/plural comparison variants for matching an arbitrary category name.
 */
export function buildNormalizedCategoryVariants(raw: string): string[] {
  const key = normalizeCategoryKey(raw);
  const spec = resolveCanonicalCategorySpec(raw);
  const variants = new Set<string>([key]);

  if (spec) {
    variants.add(spec.normalizedName);
    variants.add(spec.slug);
    for (const a of spec.aliases) {
      variants.add(normalizeCategoryKey(a));
    }
  }

  // Regular English singular/plural heuristics
  if (key.endsWith("ies") && key.length > 4) {
    variants.add(`${key.slice(0, -3)}y`);
  } else if (key.endsWith("y") && !/[aeiou]y$/.test(key) && key.length > 2) {
    variants.add(`${key.slice(0, -1)}ies`);
  }

  if (key.endsWith("es") && key.length > 3) {
    variants.add(key.slice(0, -2));
    variants.add(key.slice(0, -1));
  } else if (key.endsWith("s") && key.length > 2) {
    variants.add(key.slice(0, -1));
  } else {
    variants.add(`${key}s`);
    variants.add(`${key}es`);
  }

  return Array.from(variants);
}

type DbLike = Pick<PrismaClient, "category">;

/**
 * Finds an existing category by exact normalized name, alias, slug, or singular/plural stem.
 */
export async function findMatchingCategory(
  db: DbLike,
  input: string,
  excludeId?: string
): Promise<Category | null> {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const spec = resolveCanonicalCategorySpec(trimmed);
  const variants = buildNormalizedCategoryVariants(trimmed);
  const slugVariants = Array.from(
    new Set([
      slugifyCategory(trimmed),
      ...(spec ? [spec.slug, ...spec.aliases.map(slugifyCategory)] : []),
      ...variants.map(slugifyCategory),
    ])
  ).filter(Boolean);

  const candidates = await db.category.findMany({
    where: excludeId ? { id: { not: excludeId } } : undefined,
  });

  // 1. Exact canonical normalizedName or slug match first
  if (spec) {
    const exactCanonical = candidates.find(
      (c) =>
        normalizeCategoryKey(c.name) === spec.normalizedName ||
        (c.normalizedName && c.normalizedName === spec.normalizedName) ||
        c.slug === spec.slug
    );
    if (exactCanonical) return exactCanonical;
  }

  // 2. Match against normalizedName, lowercase name, or slug variants
  for (const cat of candidates) {
    const catKey = cat.normalizedName || normalizeCategoryKey(cat.name);
    if (variants.includes(catKey) || slugVariants.includes(cat.slug.toLowerCase())) {
      return cat;
    }
    const catSpec = resolveCanonicalCategorySpec(cat.name);
    if (spec && catSpec && catSpec.slug === spec.slug) {
      return cat;
    }
  }

  return null;
}

/**
 * Resolves a category from either categoryId (UUID or name/slug) or categoryName/category string.
 * When creating assets/inventory, prevents accidental duplicate categories by resolving aliases
 * (e.g. "laptop" / "Laptops" / "LAPTOP") directly to the unified Category record.
 */
export async function resolveCategoryReference(
  db: DbLike,
  params: { categoryId?: string | null; categoryName?: string | null }
): Promise<Category | null> {
  const { categoryId, categoryName } = params;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (categoryId && UUID_RE.test(categoryId)) {
    const byId = await db.category.findUnique({ where: { id: categoryId } });
    if (byId) return byId;
  }

  const textLookup =
    (categoryName && categoryName.trim()) ||
    (categoryId && !UUID_RE.test(categoryId) ? categoryId.trim() : "");

  if (textLookup) {
    return findMatchingCategory(db, textLookup);
  }

  return null;
}

/**
 * Resolves a query slug (including legacy slugs like "lcd", "led", "laptop", "mouse")
 * to the current canonical slug (e.g. "monitors", "laptops", "mice").
 */
export function resolveQueryCategorySlug(slug: string): string {
  const clean = slug.trim().toLowerCase();
  if (!clean) return clean;
  const spec = resolveCanonicalCategorySpec(clean);
  return spec ? spec.slug : clean;
}
