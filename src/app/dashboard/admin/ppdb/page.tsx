import { PageTitle } from "@/components/dashboard/PageTitle";
import { PpdbAdminManager } from "@/components/dashboard/PpdbAdminManager";
import { getOptionsForResource, type SelectOption } from "@/lib/admin/options";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function PpdbAdminPage() {
  const user = await requirePermission("ppdb.view");
  const options = await getOptionsForResource([
    "departments",
    "academic-years",
    "classes",
  ]).catch((): Record<string, SelectOption[]> => ({}));

  return (
    <>
      <PageTitle
        title="PPDB Admin"
        description="Verifikasi pendaftaran, perbarui status, dan terima pendaftar menjadi siswa."
      />
      <PpdbAdminManager
        canManage={hasAnyPermission(user.roles, "ppdb.manage")}
        options={options}
      />
    </>
  );
}
