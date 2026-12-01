import { ScheduleManager } from "@/components/dashboard/ScheduleManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function SchedulesPage() {
  const user = await requirePermission("schedule.view");

  return (
    <>
      <PageTitle
        title="Jadwal Pelajaran"
        description="Atur jadwal kelas dan guru. Bentrok jadwal akan ditolak otomatis."
      />
      <ScheduleManager canManage={hasAnyPermission(user.roles, "schedule.manage")} />
    </>
  );
}
