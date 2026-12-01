import { redirect } from "next/navigation";
import { GradeManager } from "@/components/dashboard/GradeManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function AdminNilaiPage() {
  const user = await requirePermission("grades.view");
  if (["siswa", "orang_tua"].includes(user.role)) redirect("/dashboard?error=forbidden");
  return (
    <>
      <PageTitle
        title="Manajemen Nilai"
        description="Atur komponen bobot dan input nilai siswa per mata pelajaran. Setiap perubahan tercatat di audit log."
      />
      <GradeManager canManage={hasAnyPermission(user.roles, "grades.manage")} />
    </>
  );
}
