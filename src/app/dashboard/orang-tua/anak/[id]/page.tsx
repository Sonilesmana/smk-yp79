import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  AnakDetail,
  type AnakDetailStudent,
  type AssignmentRow,
  type AttendanceRow,
  type GradeRow,
} from "@/components/dashboard/AnakDetail";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requireAnyRole } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default async function AnakDetailPage({ params }: Context) {
  const user = await requireAnyRole(["orang_tua"]);
  const { id } = await params;
  const parent = await queryOne<{ id: string }>("SELECT id FROM parents WHERE user_id = ?", [user.id]);
  if (!parent) notFound();

  const student = await queryOne<AnakDetailStudent & { class_id: string | null }>(
    `SELECT s.id, s.nis, s.full_name, s.status, s.class_id, s.photo_url,
            c.name AS class_name, d.name AS department_name,
            ps.relation, ps.verified_at
       FROM parent_student ps
       JOIN students s ON s.id = ps.student_id AND s.deleted_at IS NULL
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN departments d ON d.id = s.department_id
      WHERE ps.parent_id = ? AND ps.student_id = ? AND ps.verified_at IS NOT NULL`,
    [parent.id, id],
  );
  if (!student) notFound();

  const summaryRow = await queryOne<Record<string, unknown>>(
    `SELECT COUNT(ar.id) AS total,
            COALESCE(SUM(CASE WHEN ar.status IN ('present', 'late') THEN 1 ELSE 0 END), 0) AS hadir,
            COALESCE(SUM(CASE WHEN ar.status IN ('sick', 'permit') THEN 1 ELSE 0 END), 0) AS izin,
            COALESCE(SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END), 0) AS alfa
       FROM attendance_records ar
      WHERE ar.student_id = ?`,
    [student.id],
  );
  const total = toNumber(summaryRow?.total);
  const hadir = toNumber(summaryRow?.hadir);

  const recent = await queryAll<AttendanceRow>(
    `SELECT ar.id, ar.status, ar.scanned_at,
            ses.session_date, ses.start_time,
            sub.name AS subject_name, c.name AS class_name
       FROM attendance_records ar
       JOIN attendance_sessions ses ON ses.id = ar.session_id
       LEFT JOIN subjects sub ON sub.id = ses.subject_id
       LEFT JOIN classes c ON c.id = ses.class_id
      WHERE ar.student_id = ?
      ORDER BY ses.session_date DESC, ar.scanned_at DESC
      LIMIT 20`,
    [student.id],
  );

  const overallRow = await queryOne<Record<string, unknown>>(
    `SELECT ROUND(
              SUM(g.score * COALESCE(gc.weight, 0)) /
              NULLIF(SUM(COALESCE(gc.weight, 0)), 0), 2) AS average
       FROM grades g
       LEFT JOIN grade_components gc ON gc.id = g.component_id
      WHERE g.student_id = ?`,
    [student.id],
  );

  const subjects = await queryAll<GradeRow>(
    `SELECT sub.id AS subject_id, sub.name AS subject_name, sub.kkm,
            COUNT(g.id) AS grade_count,
            ROUND(
              SUM(g.score * COALESCE(gc.weight, 0)) /
              NULLIF(SUM(COALESCE(gc.weight, 0)), 0), 2) AS average
       FROM grades g
       JOIN subjects sub ON sub.id = g.subject_id
       LEFT JOIN grade_components gc ON gc.id = g.component_id
      WHERE g.student_id = ?
      GROUP BY sub.id, sub.name, sub.kkm
      ORDER BY sub.name
      LIMIT 50`,
    [student.id],
  );

  const assignments = await queryAll<AssignmentRow>(
    `SELECT a.id, a.title, a.due_at, a.max_score,
            COALESCE(sub.status, 'belum dikumpulkan') AS submission_status,
            sub.submitted_at, sub.score, sub.feedback
       FROM assignments a
       LEFT JOIN assignment_submissions sub
         ON sub.assignment_id = a.id AND sub.student_id = ?
      WHERE a.class_id = ? OR a.class_id IS NULL
      ORDER BY a.due_at DESC, a.title
      LIMIT 30`,
    [student.id, student.class_id],
  );

  return (
    <>
      <PageTitle
        title={`Detail Anak · ${student.full_name}`}
        description="Data kehadiran, nilai, dan tugas yang tercatat untuk anak Anda."
        action={
          <Link href="/dashboard/orang-tua/anak" className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted transition hover:border-brand-blue/40 hover:text-brand-blue">
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke daftar anak
          </Link>
        }
      />
      <AnakDetail
        student={student}
        attendance={{
          summary: {
            total,
            hadir,
            izin: toNumber(summaryRow?.izin),
            alfa: toNumber(summaryRow?.alfa),
            percentage: total > 0 ? Math.round((hadir / total) * 1000) / 10 : 0,
          },
          recent,
        }}
        grades={{ overallAverage: toNumber(overallRow?.average), subjects }}
        assignments={assignments}
      />
    </>
  );
}
