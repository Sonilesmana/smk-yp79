import { NextResponse } from "next/server";
import { apiGuard } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const ppdbLabels: Record<string, string> = {
  draft: "Draf",
  submitted: "Terkirim",
  verifying: "Diverifikasi",
  needs_revision: "Perlu revisi",
  verified: "Terverifikasi",
  accepted: "Diterima",
  rejected: "Ditolak",
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function GET() {
  const guard = await apiGuard("reports.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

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
      queryAll<Record<string, unknown>>(
        `SELECT a.id, a.action, a.module, a.detail, a.created_at,
                u.full_name AS user_name
           FROM audit_logs a
           LEFT JOIN users u ON u.id = a.user_id
          ORDER BY a.created_at DESC
          LIMIT 8`,
      ),
      queryAll<Record<string, unknown>>(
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
  const ppdbCount = new Map(ppdbRows.map((row) => [row.status, toNumber(row.total)]));
  const ppdb = Object.entries(ppdbLabels).map(([status, label]) => ({
    status,
    label,
    total: ppdbCount.get(status) ?? 0,
  }));

  return NextResponse.json({
    students: toNumber(students?.total),
    teachers: toNumber(teachers?.total),
    classes: toNumber(classes?.total),
    subjects: toNumber(subjects?.total),
    attendance: {
      total: totalAttendance,
      hadir: hadirAttendance,
      percentage: totalAttendance > 0 ? Math.round((hadirAttendance / totalAttendance) * 1000) / 10 : 0,
    },
    ppdb,
    gradeAverage: toNumber(grade?.average),
    auditLogs,
    lowAttendance,
  });
}
