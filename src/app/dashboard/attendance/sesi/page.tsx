import { AttendanceSessionManager } from "@/components/dashboard/AttendanceSessionManager";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

type Option = { value: string; label: string };

export default async function AttendanceSessionsPage() {
  const user = await requirePermission("attendance.view");
  const empty = { classes: [] as Option[], subjects: [] as Option[], teachers: [] as Option[] };
  let options = empty;

  try {
    const [classes, subjects, teachers] = await Promise.all([
      queryAll<{ id: string; label: string }>(
        `SELECT c.id, c.name || CASE WHEN ay.name IS NULL THEN '' ELSE ' · ' || ay.name END AS label
           FROM classes c LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
          WHERE c.is_active = 1 ORDER BY c.name`,
      ),
      queryAll<{ id: string; label: string }>(
        "SELECT id, code || ' · ' || name AS label FROM subjects WHERE is_active = 1 ORDER BY name",
      ),
      queryAll<{ id: string; label: string }>(
        `SELECT id, full_name AS label FROM teachers
          WHERE is_active = 1 AND deleted_at IS NULL ORDER BY full_name`,
      ),
    ]);
    options = {
      classes: classes.map((row) => ({ value: row.id, label: row.label })),
      subjects: subjects.map((row) => ({ value: row.id, label: row.label })),
      teachers: teachers.map((row) => ({ value: row.id, label: row.label })),
    };
  } catch {
    // Biarkan pilihan kosong agar halaman tetap menampilkan empty state.
  }

  return (
    <>
      <PageTitle
        title="Sesi Absensi"
        description="Buat sesi presensi, pantau masa berlaku, dan buka rekap kehadiran."
      />
      <AttendanceSessionManager
        options={options}
        canManage={hasAnyPermission(user.roles, "attendance.manage")}
      />
    </>
  );
}
