import { BarChart3, BookOpen, GraduationCap, School, Users } from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { ReportCenter, type ReportSummary } from "@/components/dashboard/ReportCenter";
import { StatCard } from "@/components/dashboard/StatCard";
import { requirePermission } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default async function LaporanPage() {
  const user = await requirePermission("reports.view");

  const [students, teachers, classes, subjects, attendance, grade, ppdbRows, auditLogs, lowAttendance] =
    await Promise.all([
      queryOne<{ total: number }>("SELECT COALESCE(COUNT(*), 0) AS total FROM students WHERE deleted_at IS NULL"),
      queryOne<{ total: number }>("SELECT COALESCE(COUNT(*), 0) AS total FROM teachers WHERE deleted_at IS NULL"),
      queryOne<{ total: number }>("SELECT COALESCE(COUNT(*), 0) AS total FROM classes WHERE is_active = 1"),
      queryOne<{ total: number }>("SELECT COALESCE(COUNT(*), 0) AS total FROM subjects WHERE is_active = 1"),
      queryOne<{ total: number; hadir: number }>(
        `SELECT COUNT(ar.id) AS total,
                COALESCE(SUM(CASE WHEN ar.status IN ('present', 'late') THEN 1 ELSE 0 END), 0) AS hadir
           FROM attendance_records ar
          WHERE date(ar.scanned_at) >= date('now', '-30 days')`,
      ),
      queryOne<{ average: number | null }>(
        `SELECT ROUND(
                  SUM(g.score * COALESCE(gc.weight, 0)) /
                  NULLIF(SUM(COALESCE(gc.weight, 0)), 0), 2) AS average
           FROM grades g
           LEFT JOIN grade_components gc ON gc.id = g.component_id`,
      ),
      queryAll<{ status: string; total: number }>(
        `SELECT status, COALESCE(COUNT(*), 0) AS total
           FROM ppdb_applications
          GROUP BY status`,
      ),
      queryAll<{
        id: string;
        action: string;
        module: string;
        detail: string | null;
        created_at: string;
        user_name: string | null;
      }>(
        `SELECT a.id, a.action, a.module, a.detail, a.created_at,
                u.full_name AS user_name
           FROM audit_logs a
           LEFT JOIN users u ON u.id = a.user_id
          ORDER BY a.created_at DESC
          LIMIT 8`,
      ),
      queryAll<{
        id: string;
        full_name: string;
        class_name: string | null;
        total: number;
        hadir: number;
        percentage: number;
      }>(
        `SELECT s.id, s.full_name, c.name AS class_name,
                COUNT(ar.id) AS total,
                COALESCE(SUM(CASE WHEN ar.status IN ('present', 'late') THEN 1 ELSE 0 END), 0) AS hadir,
                ROUND(100.0 * COALESCE(SUM(CASE WHEN ar.status IN ('present', 'late') THEN 1 ELSE 0 END), 0)
                      / NULLIF(COUNT(ar.id), 0), 1) AS percentage
           FROM students s
           JOIN attendance_records ar ON ar.student_id = s.id
           LEFT JOIN classes c ON c.id = s.class_id
          WHERE s.deleted_at IS NULL AND date(ar.scanned_at) >= date('now', '-30 days')
          GROUP BY s.id, s.full_name, c.name
          ORDER BY percentage ASC, total DESC
          LIMIT 5`,
      ),
    ]);

  const totalAttendance = toNumber(attendance?.total);
  const hadirAttendance = toNumber(attendance?.hadir);
  const ppdbLabels: Record<string, string> = {
    draft: "Draf",
    submitted: "Terkirim",
    verifying: "Diverifikasi",
    needs_revision: "Perlu revisi",
    verified: "Terverifikasi",
    accepted: "Diterima",
    rejected: "Ditolak",
  };
  const ppdbCount = new Map(ppdbRows.map((row) => [row.status, toNumber(row.total)]));

  const summary: ReportSummary = {
    students: toNumber(students?.total),
    teachers: toNumber(teachers?.total),
    classes: toNumber(classes?.total),
    subjects: toNumber(subjects?.total),
    attendance: {
      total: totalAttendance,
      hadir: hadirAttendance,
      percentage: totalAttendance > 0 ? Math.round((hadirAttendance / totalAttendance) * 1000) / 10 : 0,
    },
    ppdb: Object.entries(ppdbLabels).map(([status, label]) => ({
      status,
      label,
      total: ppdbCount.get(status) ?? 0,
    })),
    gradeAverage: toNumber(grade?.average),
    auditLogs,
    lowAttendance,
  };

  return (
    <>
      <PageTitle
        title="Laporan & Grafik"
        description="Ringkasan eksekutif dan pusat ekspor data sekolah. Angka diambil langsung dari database."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Siswa" value={summary.students} icon={GraduationCap} />
        <StatCard label="Guru" value={summary.teachers} icon={Users} />
        <StatCard label="Kelas Aktif" value={summary.classes} icon={School} />
        <StatCard label="Mata Pelajaran Aktif" value={summary.subjects} icon={BookOpen} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Kehadiran 30 Hari"
          value={`${summary.attendance.percentage}%`}
          icon={BarChart3}
          hint={`${summary.attendance.hadir} hadir/terlambat dari ${summary.attendance.total} catatan.`}
        />
        <StatCard
          label="Rata-rata Nilai"
          value={summary.gradeAverage}
          icon={GraduationCap}
          hint="Dihitung dari bobot komponen nilai yang tercatat."
        />
      </div>
      <div className="mt-6">
        <ReportCenter summary={summary} canExport={hasAnyPermission(user.roles, "reports.export")} />
      </div>
    </>
  );
}
