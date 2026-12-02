import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatBusinessCode } from "@/lib/code-generator";
import { recordAuditLog } from "@/lib/audit";
import { getRequestMeta, hasPermission, requireApiPermission } from "@/lib/rbac";

const createPrSchema = z.object({
  title: z.string().trim().min(3).max(160),
  justification: z.string().trim().max(1000).optional().nullable(),
  estimatedCost: z.coerce.number().min(0).optional().nullable(),
  vendorId: z.string().uuid().optional().nullable(),
});

const actionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "CREATE_PO"]),
  requestId: z.string().uuid(),
  vendorId: z.string().uuid().optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid().optional().nullable(),
        itemName: z.string().trim().min(1),
        quantityOrdered: z.number().int().min(1),
        unitPrice: z.number().min(0),
      })
    )
    .optional(),
});

export async function GET() {
  const auth = await requireApiPermission("procurement:view");
  if (auth.errorResponse) return auth.errorResponse;

  const [requests, orders] = await Promise.all([
    prisma.purchaseRequest.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        vendor: { select: { id: true, name: true } },
        requestedBy: { select: { fullName: true } },
        approvedBy: { select: { fullName: true } },
      },
    }),
    prisma.purchaseOrder.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        vendor: { select: { id: true, name: true } },
        items: { include: { inventoryItem: { select: { itemCode: true, name: true } } } },
      },
    }),
  ]);

  return NextResponse.json({ requests, orders });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiPermission("procurement:request");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = createPrSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  // Note: Creating a purchase request NEVER increases stock.
  const count = await prisma.purchaseRequest.count();
  const request = await prisma.purchaseRequest.create({
    data: {
      requestCode: formatBusinessCode("BAL-PUR", count + 1),
      title: parsed.data.title,
      justification: parsed.data.justification ?? null,
      estimatedCost: parsed.data.estimatedCost ?? null,
      vendorId: parsed.data.vendorId ?? null,
      requestedById: auth.ctx.userId,
      status: "SUBMITTED",
    },
  });

  await prisma.notification.create({
    data: {
      type: "PURCHASE_APPROVAL",
      title: `Purchase Request Submitted: ${request.requestCode}`,
      message: request.title,
      linkUrl: "/procurement",
    },
  });

  return NextResponse.json({ request }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiPermission("procurement:approve");
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid procurement action" }, { status: 400 });
  }

  const { action, requestId, vendorId, items } = parsed.data;
  const pr = await prisma.purchaseRequest.findUnique({ where: { id: requestId } });
  if (!pr) {
    return NextResponse.json({ error: "Purchase request not found" }, { status: 404 });
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  if (action === "APPROVE" || action === "REJECT") {
    if (!hasPermission(auth.ctx, "procurement:approve")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const updated = await prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        status: action === "APPROVE" ? "APPROVED" : "REJECTED",
        approvedById: auth.ctx.userId,
        approvedAt: new Date(),
      },
    });
    await recordAuditLog({
      userId: auth.ctx.userId,
      action: `PURCHASE_${action}`,
      entity: "PurchaseRequest",
      entityId: requestId,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({ request: updated });
  }

  // CREATE_PO — still does NOT increase stock until goods receiving!
  if (!vendorId || !items?.length) {
    return NextResponse.json({ error: "Vendor and PO items required" }, { status: 400 });
  }

  const totalAmount = items.reduce((s, i) => s + i.quantityOrdered * i.unitPrice, 0);
  const poCount = await prisma.purchaseOrder.count();
  const po = await prisma.$transaction(async (tx) => {
    await tx.purchaseRequest.update({
      where: { id: requestId },
      data: { status: "ORDERED" },
    });
    return tx.purchaseOrder.create({
      data: {
        poCode: formatBusinessCode("BAL-PO", poCount + 1),
        purchaseRequestId: requestId,
        vendorId,
        createdById: auth.ctx.userId,
        status: "ISSUED",
        totalAmount,
        items: {
          create: items.map((i) => ({
            inventoryItemId: i.inventoryItemId ?? null,
            itemName: i.itemName,
            quantityOrdered: i.quantityOrdered,
            unitPrice: i.unitPrice,
          })),
        },
      },
      include: { items: true },
    });
  });

  return NextResponse.json({ order: po }, { status: 201 });
}
