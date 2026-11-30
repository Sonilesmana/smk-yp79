import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminDashboardEntry() {
  await requireAnyRole(["super_admin", "admin_sekolah", "operator"]);
  redirect("/dashboard");
}
