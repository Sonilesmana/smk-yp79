import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

type StudentRow = {
  id: string;
  nis: string;
  full_name: string;
  status: string;
  class_id: string | null;
  photo_url: string | null;
  class_name: string | null;
  department_name: string | null;
  relation: string;
  verified_at: string;
};

function number(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function GET(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (user.role !== "orang_tua") {
    return NextResponse.json({ error: "Hanya akun orang tua yang dapat mengakses data ini." }, { status: 403 });
  }

  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Identitas siswa tidak valid." }, { status: 400 });
  }

  const parent = await queryOne<{ id: string }>("SELECT id FROM parents WHERE user_id = ?", [user.id]);
  if (!parent) return NextResponse.json({ error: "Data orang tua tidak ditemukan." }, { status: 404 });

  const student = await queryOne<StudentRow>(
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
  if (!student) return NextResponse.json({ error: "Anak tidak ditemukan atau relasi belum diverifikasi." }, { status: 404 });

  const attendanceSummary = await queryOne<Record<string, unknown>>(
    `SELECT COUNT(ar.id) AS total,
            COALESCE(SUM(CASE WHEN ar.status IN ('present', 'late') THEN 1 ELSE 0 END), 0) AS hadir,
            COALESCE(SUM(CASE WHEN ar.status IN ('sick', 'permit') THEN 1 ELSE 0 END), 0) AS izin,
            COALESCE(SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END), 0) AS alfa
       FROM attendance_records ar
      WHERE ar.student_id = ?`,
    [student.id],
  );
  const totalAttendance = number(attendanceSummary?.total);
  const hadirAttendance = number(attendanceSummary?.hadir);

  const attendance = await queryAll<Record<string, unknown>>(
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

  const gradeAverage = await queryOne<Record<string, unknown>>(
    `SELECT ROUND(
              SUM(g.score * COALESCE(gc.weight, 0)) /
              NULLIF(SUM(COALESCE(gc.weight, 0)), 0), 2) AS average
       FROM grades g
       LEFT JOIN grade_components gc ON gc.id = g.component_id
      WHERE g.student_id = ?`,
    [student.id],
  );

  const gradeSubjects = await queryAll<Record<string, unknown>>(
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

  const assignments = await queryAll<Record<string, unknown>>(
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

  return NextResponse.json({
    student,
    attendance: {
      summary: {
        total: totalAttendance,
        hadir: hadirAttendance,
        izin: number(attendanceSummary?.izin),
        alfa: number(attendanceSummary?.alfa),
        percentage: totalAttendance > 0 ? Math.round((hadirAttendance / totalAttendance) * 1000) / 10 : 0,
      },
      recent: attendance,
    },
    grades: {
      overallAverage: number(gradeAverage?.average),
      subjects: gradeSubjects,
    },
    assignments,
  });
}
