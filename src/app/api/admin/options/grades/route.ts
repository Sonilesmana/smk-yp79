import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { apiGuard } from "@/lib/auth";
import { queryAll } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const guard = await apiGuard("grades.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const classId = (new URL(request.url).searchParams.get("class_id") || "").trim().slice(0, 80);
  const studentArgs: Value[] = [];
  const studentClauses = ["s.deleted_at IS NULL"];
  if (classId) {
    studentClauses.push(`(s.class_id = ? OR EXISTS (
      SELECT 1 FROM class_students cs
       WHERE cs.student_id = s.id AND cs.class_id = ? AND cs.left_at IS NULL
    ))`);
    studentArgs.push(classId, classId);
  }
  if (guard.user.role === "siswa") {
    studentClauses.push("s.user_id = ?");
    studentArgs.push(guard.user.id);
  } else if (guard.user.role === "orang_tua") {
    studentClauses.push(
      "s.id IN (SELECT student_id FROM parent_student WHERE parent_id = (SELECT id FROM parents WHERE user_id = ? LIMIT 1))",
    );
    studentArgs.push(guard.user.id);
  }
  const studentWhere = `WHERE ${studentClauses.join(" AND ")}`;

  try {
    const [academicYears, semesters, subjects, classes, students] = await Promise.all([
      queryAll(
        "SELECT id, name FROM academic_years ORDER BY name DESC",
      ),
      queryAll(
        `SELECT s.id, s.academic_year_id, s.name, s.term
           FROM semesters s
          ORDER BY s.academic_year_id DESC, s.term DESC`,
      ),
      queryAll(
        "SELECT id, name, kkm FROM subjects WHERE is_active = 1 ORDER BY name",
      ),
      queryAll(
        `SELECT c.id, c.name, c.academic_year_id
           FROM classes c
          WHERE c.is_active = 1
          ORDER BY c.name`,
      ),
      queryAll(
        `SELECT s.id, s.full_name, s.nis, s.class_id
           FROM students s
           ${studentWhere}
          ORDER BY s.full_name
          LIMIT 2000`,
        studentArgs,
      ),
    ]);

    return NextResponse.json({ academicYears, semesters, subjects, classes, students });
  } catch {
    return NextResponse.json({ error: "Pilihan nilai belum tersedia." }, { status: 500 });
  }
}
