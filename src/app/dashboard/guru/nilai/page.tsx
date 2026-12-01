import { redirect } from "next/navigation";
import { GradeManager } from "@/components/dashboard/GradeManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function GuruNilaiPage() {
  const user = await requirePermission("grades.view");
  if (["siswa", "orang_tua"].includes(user.role)) redirect("/dashboard?error=forbidden");
  return (
    <>
      <PageTitle
        title="Input Nilai Siswa"
        description="Kelola komponen dan nilai siswa untuk mata pelajaran yang Anda ampu."
      />
      <GradeManager canManage={hasAnyPermission(user.roles, "grades.manage")} compact />
    </>
  );
}
