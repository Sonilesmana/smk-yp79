import { NextResponse } from "next/server";
import { apiGuard } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { getReferenceOptions } from "@/lib/admin/options";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Option = { value: string; label: string };

export async function GET() {
  const guard = await apiGuard("schedule.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const [classes, subjects, teachers, semesters, academicYears] = await Promise.all([
      getReferenceOptions("classes"),
      queryAll<{ id: string; label: string }>(
        "SELECT id, code || ' · ' || name AS label FROM subjects WHERE is_active = 1 ORDER BY name",
      ),
      getReferenceOptions("teachers"),
      getReferenceOptions("semesters"),
      getReferenceOptions("academic-years"),
    ]);

    return NextResponse.json({
      options: {
        classes,
        subjects: subjects.map((row) => ({ value: row.id, label: row.label })) satisfies Option[],
        teachers,
        semesters,
        academicYears,
      },
    });
  } catch {
    return NextResponse.json({
      options: {
        classes: [],
        subjects: [],
        teachers: [],
        semesters: [],
        academicYears: [],
      },
    });
  }
}
