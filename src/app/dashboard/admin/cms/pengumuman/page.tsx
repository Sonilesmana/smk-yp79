import { CmsAnnouncementManager } from "@/components/dashboard/CmsAnnouncementManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CmsAnnouncementPage() {
  const user = await requirePermission("news.view");

  return (
    <>
      <PageTitle
        title="Pengumuman"
        description="Kelola pengumuman untuk dashboard pengguna. Isi dibersihkan dari tag HTML."
      />
      <CmsAnnouncementManager canManage={hasAnyPermission(user.roles, "news.manage")} />
    </>
  );
}
