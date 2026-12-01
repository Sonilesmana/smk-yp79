import { PageTitle } from "@/components/dashboard/PageTitle";
import { SettingsForm } from "@/components/dashboard/SettingsForm";
import { hasAnyPermission } from "@/lib/rbac";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/services/content";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requirePermission("settings.view");
  const settings = await getSettings();
  return (
    <>
      <PageTitle
        title="Pengaturan Website"
        description="Konten yang ditampilkan pada website publik. Perubahan langsung tersedia setelah disimpan."
      />
      <SettingsForm settings={settings} canEdit={hasAnyPermission(user.roles, "settings.manage")} />
    </>
  );
}
