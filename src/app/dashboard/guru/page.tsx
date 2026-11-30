import { BookOpenCheck, ClipboardList, Users } from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAnyRole } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function GuruDashboard() {
  const user = await requireAnyRole(["guru", "wali_kelas", "super_admin", "admin_sekolah", "kepala_sekolah", "wakil_kepala_sekolah"]);

  let teacher: { id: string; full_name: string } | null = null;
  let classCount = 0;
  let assignmentCount = 0;
  let schedule: { id: string; day_of_week: number; start_time: string; end_time: string; class_name: string; subject_name: string }[] = [];

  try {
    teacher = await queryOne<{ id: string; full_name: string }>(
      "SELECT id, full_name FROM teachers WHERE user_id = ? AND deleted_at IS NULL",
      [user.id],
    );
    if (teacher) {
      const [classes, assignments, schedules] = await Promise.all([
        queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM teacher_subjects WHERE teacher_id = ?", [teacher.id]),
        queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM assignments WHERE teacher_id = ?", [teacher.id]),
        queryAll<typeof schedule[number]>(
          `SELECT s.id, s.day_of_week, s.start_time, s.end_time, c.name AS class_name, su.name AS subject_name
             FROM schedules s
             JOIN classes c ON c.id = s.class_id
             JOIN subjects su ON su.id = s.subject_id
            WHERE s.teacher_id = ?
            ORDER BY s.day_of_week, s.start_time LIMIT 10`,
          [teacher.id],
        ),
      ]);
      classCount = Number(classes?.total ?? 0);
      assignmentCount = Number(assignments?.total ?? 0);
      schedule = schedules;
    }
  } catch {
    // Empty state.
  }

  return (
    <>
      <PageTitle title="Dashboard Guru" description={teacher ? `Halo, ${teacher.full_name}` : "Akun Anda belum terhubung dengan data guru."} />
      {!teacher ? (
        <EmptyState
          title="Data guru belum terhubung"
          description="Hubungan akun dengan data guru dibuat oleh administrator melalui modul Data Guru."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Kelas Diampu" value={classCount} icon={Users} />
            <StatCard label="Tugas Dibuat" value={assignmentCount} icon={ClipboardList} />
            <StatCard label="Jadwal Tersimpan" value={schedule.length} icon={BookOpenCheck} hint="10 jadwal teratas" />
          </div>
          <section className="surface-card mt-6 p-6">
            <h2 className="text-sm font-bold text-ink">Jadwal Mengajar</h2>
            {schedule.length > 0 ? (
              <ul className="mt-4 divide-y divide-line">
                {schedule.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">{item.subject_name}</p>
                      <p className="text-xs text-muted">Kelas {item.class_name}</p>
                    </div>
                    <span className="text-xs font-semibold text-muted">
                      Hari ke-{item.day_of_week} · {item.start_time}–{item.end_time}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted">Belum ada jadwal mengajar yang tersimpan.</p>
            )}
          </section>
          <p className="mt-6 text-xs text-muted">
            Fitur presensi kelas, input nilai, dan e-learning tersedia pada tahap implementasi berikutnya.
          </p>
        </>
      )}
    </>
  );
}
