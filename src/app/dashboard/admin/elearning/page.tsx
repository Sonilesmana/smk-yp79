import { redirect } from "next/navigation";
import { ElearningManager } from "@/components/dashboard/ElearningManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function AdminElearningPage() {
  const user = await requirePermission("elearning.view");
  if (user.role === "siswa") redirect("/dashboard?error=forbidden");
  return (
    <>
      <PageTitle
        title="E-learning"
        description="Kelola materi, tugas, dan penilaian pengumpulan siswa. Tautan file diisi sebagai teks."
      />
      <ElearningManager canManage={hasAnyPermission(user.roles, "elearning.manage")} />
    </>
  );
}
