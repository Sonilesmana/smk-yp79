import { BookOpen, CalendarCheck2, GraduationCap, NotebookPen } from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAnyRole } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

type StudentRow = { id: string; full_name: string; nis: string; class_name: string | null };

export default async function SiswaDashboard() {
  const user = await requireAnyRole(["siswa", "super_admin", "admin_sekolah"]);
  let student: StudentRow | null = null;
  let attendance = 0;
  let grades = 0;

  try {
    student = await queryOne<StudentRow>(
      `SELECT s.id, s.full_name, s.nis, c.name AS class_name
         FROM students s LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.user_id = ? AND s.deleted_at IS NULL`,
      [user.id],
    );
    if (student) {
      const [attendanceRow, gradeRow] = await Promise.all([
        queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM attendance_records WHERE student_id = ?", [student.id]),
        queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM grades WHERE student_id = ?", [student.id]),
      ]);
      attendance = Number(attendanceRow?.total ?? 0);
      grades = Number(gradeRow?.total ?? 0);
    }
  } catch {
    // Empty state.
  }

  return (
    <>
      <PageTitle title="Dashboard Siswa" description={student ? `${student.full_name} · NIS ${student.nis}` : undefined} />
      {!student ? (
        <EmptyState
          icon={GraduationCap}
          title="Data siswa belum terhubung"
          description="Akun Anda belum terhubung dengan data siswa. Hubungi administrator sekolah."
        />
      ) : (
        <>
          <div className="surface-card mb-6 p-6">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">Kelas Saat Ini</p>
            <p className="mt-2 text-lg font-bold text-ink">{student.class_name || "Belum ditentukan"}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Kehadiran Tercatat" value={attendance} icon={CalendarCheck2} />
            <StatCard label="Nilai Tercatat" value={grades} icon={NotebookPen} />
            <StatCard label="Materi Tersedia" value={0} icon={BookOpen} hint="Modul e-learning menyusul" />
          </div>
        </>
      )}
    </>
  );
}
