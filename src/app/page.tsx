import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect("/login");
  }
  redirect("/dashboard");
}
