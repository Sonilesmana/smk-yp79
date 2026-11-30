import { CmsAchievementManager } from "@/components/dashboard/CmsAchievementManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CmsAchievementPage() {
  const user = await requirePermission("achievements.view");

  return (
    <>
      <PageTitle
        title="Prestasi"
        description="Kelola daftar prestasi sekolah yang ditampilkan pada halaman publik."
      />
      <CmsAchievementManager canManage={hasPermission(user.role, "achievements.manage")} />
    </>
  );
}
