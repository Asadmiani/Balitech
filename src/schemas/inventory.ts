import { z } from "zod";
import { InventoryStatus } from "@prisma/client";

export function computeInventoryStatus(availableQty: number, minStockLevel: number): InventoryStatus {
  if (availableQty <= 0) return "OUT_OF_STOCK";
  if (availableQty <= minStockLevel) return "LOW_STOCK";
  return "IN_STOCK";
}

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  iconName: z.string().trim().max(40).optional(),
  parentId: z.string().uuid().optional().nullable(),
});

export const updateCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().nullable(),
  iconName: z.string().trim().max(40).optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
});

export const createInventorySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    categoryId: z.string().trim().min(1).optional(),
    categoryName: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    brand: z.string().trim().min(1).max(80),
    model: z.string().trim().min(1).max(120),
    totalQty: z.coerce.number().int().min(0).default(0),
    serialNumber: z.string().trim().max(120).optional().nullable(),
    specification: z.string().trim().max(1000).optional().nullable(),
    description: z.string().trim().max(2000).optional().nullable(),
    purchasePrice: z.coerce.number().min(0).optional().nullable(),
    purchaseDate: z.string().optional().nullable(),
    vendorId: z.string().uuid().optional().nullable(),
    warrantyMonths: z.coerce.number().int().min(0).max(240).optional().nullable(),
    locationId: z.string().uuid().optional().nullable(),
    storageShelf: z.string().trim().max(80).optional().nullable(),
    condition: z.enum(["NEW", "GOOD", "FAIR", "FAULTY", "DAMAGED", "RETIRED"]).default("NEW"),
    minStockLevel: z.coerce.number().int().min(0).default(2),
    maxStockLevel: z.coerce.number().int().min(0).optional().nullable(),
    isSerialized: z.boolean().default(false),
  })
  .refine((d) => Boolean(d.categoryId || d.categoryName || d.category), {
    message: "Category is required",
    path: ["categoryId"],
  });

export const updateInventorySchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  categoryId: z.string().trim().min(1).optional(),
  categoryName: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  brand: z.string().trim().min(1).max(80).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  serialNumber: z.string().trim().max(120).optional().nullable(),
  specification: z.string().trim().max(1000).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  purchasePrice: z.coerce.number().min(0).optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  vendorId: z.string().uuid().optional().nullable(),
  warrantyMonths: z.coerce.number().int().min(0).max(240).optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  storageShelf: z.string().trim().max(80).optional().nullable(),
  condition: z.enum(["NEW", "GOOD", "FAIR", "FAULTY", "DAMAGED", "RETIRED"]).optional(),
  minStockLevel: z.coerce.number().int().min(0).optional(),
  maxStockLevel: z.coerce.number().int().min(0).optional().nullable(),
  isSerialized: z.boolean().optional(),
});

export const createAssetSchema = z
  .object({
    inventoryItemId: z.string().uuid().optional().nullable(),
    name: z.string().trim().min(2).max(160),
    categoryId: z.string().trim().min(1).optional(),
    categoryName: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    brand: z.string().trim().min(1).max(80),
    model: z.string().trim().min(1).max(120),
    serialNumber: z.string().trim().max(120).optional().nullable(),
    serviceTag: z.string().trim().max(120).optional().nullable(),
    specification: z.string().trim().max(1000).optional().nullable(),
    processor: z.string().trim().max(120).optional().nullable(),
    ram: z.string().trim().max(60).optional().nullable(),
    storage: z.string().trim().max(60).optional().nullable(),
    operatingSystem: z.string().trim().max(120).optional().nullable(),
    macAddress: z.string().trim().max(60).optional().nullable(),
    hostname: z.string().trim().max(120).optional().nullable(),
    purchasePrice: z.coerce.number().min(0).optional().nullable(),
    purchaseDate: z.string().optional().nullable(),
    warrantyMonths: z.coerce.number().int().min(0).max(240).optional().nullable(),
    locationId: z.string().uuid().optional().nullable(),
    stationNumber: z.string().trim().max(60).optional().nullable(),
    condition: z.enum(["NEW", "GOOD", "FAIR", "FAULTY", "DAMAGED", "RETIRED"]).default("NEW"),
    notes: z.string().trim().max(2000).optional().nullable(),
  })
  .refine((d) => Boolean(d.categoryId || d.categoryName || d.category), {
    message: "Category is required",
    path: ["categoryId"],
  });
