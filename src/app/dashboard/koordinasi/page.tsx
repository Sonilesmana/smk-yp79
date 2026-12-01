import { CoordinationCenter } from "@/components/dashboard/CoordinationCenter";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CoordinationPage() {
  const user = await requirePermission("coordination.view");
  return (
    <>
      <PageTitle
        title="Pusat Koordinasi Sekolah"
        description="Kelola tugas, permintaan data, laporan, dan persetujuan antarbagian dalam satu alur kerja."
      />
      <CoordinationCenter
        currentUserId={user.id}
        canManage={hasAnyPermission(user.roles, "coordination.manage")}
        canApprove={hasAnyPermission(user.roles, "workflow.approve")}
      />
    </>
  );
}
