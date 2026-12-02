import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { requireApiPermission } from "@/lib/rbac";

const vendorSchema = z.object({
  name: z.string().trim().min(2).max(140),
  contactName: z.string().trim().max(120).optional().nullable(),
  email: z.string().trim().email().optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
});

export async function GET() {
  const auth = await requireApiPermission("procurement:view");
  if (auth.errorResponse) return auth.errorResponse;

  const vendors = await prisma.vendor.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { purchaseOrders: true, inventoryItems: true } } },
  });
  return NextResponse.json({ vendors });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("procurement:request");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = vendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const count = await prisma.vendor.count();
  const vendor = await prisma.vendor.create({
    data: {
      vendorCode: formatBusinessCode("BAL-VND", count + 1),
      ...parsed.data,
    },
  });
  return NextResponse.json({ vendor }, { status: 201 });
}
