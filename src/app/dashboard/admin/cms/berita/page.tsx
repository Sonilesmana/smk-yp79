import { CmsNewsManager } from "@/components/dashboard/CmsNewsManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";
import type { SelectOption } from "@/lib/admin/options";

export const dynamic = "force-dynamic";

export default async function CmsNewsPage() {
  const user = await requirePermission("news.view");
  const categories = await queryAll<{ id: string; name: string }>(
    "SELECT id, name FROM news_categories ORDER BY name",
  ).catch((): { id: string; name: string }[] => []);
  const options: SelectOption[] = categories.map((row) => ({
    value: String(row.id),
    label: String(row.name),
  }));

  return (
    <>
      <PageTitle
        title="Berita"
        description="Kelola berita pada halaman publik. Konten HTML dibersihkan otomatis sebelum disimpan."
      />
      <CmsNewsManager
        canManage={hasAnyPermission(user.roles, "news.manage")}
        categories={options}
      />
    </>
  );
}
