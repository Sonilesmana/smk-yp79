import { NextResponse } from "next/server";
import { apiGuard } from "@/lib/auth";
import { queryAll } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const guard = await apiGuard("elearning.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const [academicYears, semesters, subjects, classes, teachers] = await Promise.all([
      queryAll("SELECT id, name FROM academic_years ORDER BY name DESC"),
      queryAll(
        `SELECT s.id, s.academic_year_id, s.name, s.term
           FROM semesters s
          ORDER BY s.academic_year_id DESC, s.term DESC`,
      ),
      queryAll("SELECT id, name FROM subjects WHERE is_active = 1 ORDER BY name"),
      queryAll(
        `SELECT id, name, academic_year_id FROM classes
          WHERE is_active = 1 ORDER BY name`,
      ),
      queryAll(
        `SELECT id, full_name FROM teachers
          WHERE is_active = 1 AND deleted_at IS NULL ORDER BY full_name`,
      ),
    ]);

    return NextResponse.json({ academicYears, semesters, subjects, classes, teachers });
  } catch {
    return NextResponse.json({ error: "Pilihan e-learning belum tersedia." }, { status: 500 });
  }
}
