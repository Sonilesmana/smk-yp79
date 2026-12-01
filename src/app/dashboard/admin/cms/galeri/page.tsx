import { CmsGalleryManager } from "@/components/dashboard/CmsGalleryManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CmsGalleryPage() {
  const user = await requirePermission("gallery.view");

  return (
    <>
      <PageTitle
        title="Galeri"
        description="Kelola album dan foto galeri sekolah. Perubahan langsung tampil di halaman publik."
      />
      <CmsGalleryManager canManage={hasAnyPermission(user.roles, "gallery.manage")} />
    </>
  );
}
