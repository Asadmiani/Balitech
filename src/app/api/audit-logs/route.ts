import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission("audit:view");
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity")?.trim() || "";
  const action = searchParams.get("action")?.trim() || "";

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(entity ? { entity: { contains: entity, mode: "insensitive" } } : {}),
      ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 150,
    include: {
      user: { select: { username: true, fullName: true } },
    },
  });

  return NextResponse.json({ logs });
}
