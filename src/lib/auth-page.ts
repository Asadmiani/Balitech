import { redirect } from "next/navigation";
import { getSessionContext, hasPermission, AuthContext } from "@/lib/rbac";

export async function requirePageAuth(requiredPermission?: string): Promise<AuthContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect("/login");
  }
  if (requiredPermission && !hasPermission(ctx, requiredPermission)) {
    redirect("/dashboard");
  }
  return ctx;
}
