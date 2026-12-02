import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/rbac";
import { getDashboardData } from "@/services/dashboard.service";

export async function GET() {
  const auth = await requireApiPermission("dashboard:view");
  if (auth.errorResponse) return auth.errorResponse;

  const data = await getDashboardData();
  return NextResponse.json(data);
}
