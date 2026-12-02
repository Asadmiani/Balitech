import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/rbac";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const notifications = await prisma.notification.findMany({
    where: { OR: [{ userId: ctx.userId }, { userId: null }] },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (body.id) {
    await prisma.notification.update({
      where: { id: body.id },
      data: { isRead: true },
    });
  } else {
    await prisma.notification.updateMany({
      where: { OR: [{ userId: ctx.userId }, { userId: null }], isRead: false },
      data: { isRead: true },
    });
  }

  return NextResponse.json({ success: true });
}
