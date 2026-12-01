import { MigrationButton } from "@/components/dashboard/MigrationButton";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requireAnyRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MigrationPage() {
  await requireAnyRole(["super_admin"]);
  return (
    <>
      <PageTitle
        title="Migrasi Sistem"
        description="Sinkronkan struktur database produksi dengan fondasi 15 role dan Pusat Koordinasi Sekolah."
      />
      <MigrationButton />
    </>
  );
}
