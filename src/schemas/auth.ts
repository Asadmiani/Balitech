import { z } from "zod";

export const loginSchema = z.object({
  identifier: z.string().trim().min(2, "Username or email is required").max(120),
  password: z.string().min(1, "Password is required").max(200),
  rememberMe: z.boolean().optional().default(false),
  totpCode: z.string().trim().regex(/^\d{6}$/, "6-digit MFA code required").optional(),
});

export const mfaVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Must be a 6-digit TOTP code"),
});

export const createUserSchema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  roleCodes: z.array(z.enum(["SUPER_ADMIN", "IT_ADMIN", "IT_TECHNICIAN", "INVENTORY_MANAGER", "VIEWER_AUDITOR"])).min(1),
  isActive: z.boolean().optional().default(true),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  isActive: z.boolean().optional(),
  roleCodes: z.array(z.enum(["SUPER_ADMIN", "IT_ADMIN", "IT_TECHNICIAN", "INVENTORY_MANAGER", "VIEWER_AUDITOR"])).min(1).optional(),
  newPassword: z.string().min(10).max(200).optional(),
});
