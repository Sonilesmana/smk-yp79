import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { db, queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const idSchema = z.string().trim().min(1).max(80);

const schema = z.object({
  academic_year_id: idSchema,
  semester_id: idSchema,
  subject_id: idSchema,
  class_id: idSchema.nullable().optional(),
  entries: z
    .array(
      z.object({
        student_id: idSchema,
        scores: z.record(z.string().min(1).max(80), z.number().min(0).max(100)),
      }),
    )
    .min(1)
    .max(200),
});

const filterKeys = ["class_id", "subject_id", "semester_id", "student_id"] as const;

function buildFilter(request: Request, alias = "g"): { sql: string; args: Value[] } {
  const url = new URL(request.url);
  const clauses: string[] = [];
  const args: Value[] = [];
  for (const key of filterKeys) {
    const value = (url.searchParams.get(key) || "").trim();
    if (value) {
      clauses.push(`${alias}.${key} = ?`);
      args.push(value.slice(0, 80));
    }
  }
  const academicYear = (url.searchParams.get("academic_year_id") || "").trim();
  if (academicYear) {
    clauses.push(`${alias}.academic_year_id = ?`);
    args.push(academicYear.slice(0, 80));
  }
  return { sql: clauses.length ? `AND ${clauses.join(" AND ")}` : "", args };
}

export async function GET(request: Request) {
  const guard = await apiGuard("grades.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const filter = buildFilter(request);
  if (guard.user.role === "siswa") {
    filter.sql +=
      " AND g.student_id = (SELECT id FROM students WHERE user_id = ? AND deleted_at IS NULL LIMIT 1)";
    filter.args.push(guard.user.id);
  } else if (guard.user.role === "orang_tua") {
    filter.sql +=
      " AND g.student_id IN (SELECT student_id FROM parent_student WHERE parent_id = (SELECT id FROM parents WHERE user_id = ? LIMIT 1))";
    filter.args.push(guard.user.id);
  }
  const isSummary = new URL(request.url).searchParams.get("view") === "summary";

  try {
    if (isSummary) {
      const rows = await queryAll(
        `SELECT g.student_id, stu.full_name AS student_name, stu.nis,
                g.subject_id, sub.name AS subject_name, sub.kkm,
                g.semester_id, sem.name AS semester_name, g.academic_year_id,
                ROUND(
                  SUM(g.score * COALESCE(gc.weight, 0))
                  / NULLIF(SUM(COALESCE(gc.weight, 0)), 0), 2
                ) AS final_score,
                ROUND(SUM(COALESCE(gc.weight, 0)), 2) AS total_weight
           FROM grades g
           JOIN students stu ON stu.id = g.student_id
           JOIN grade_components gc
             ON gc.id = g.component_id
            AND gc.weight > 0
            AND gc.subject_id = g.subject_id
            AND gc.semester_id = g.semester_id
            AND gc.academic_year_id = g.academic_year_id
           LEFT JOIN subjects sub ON sub.id = g.subject_id
           LEFT JOIN semesters sem ON sem.id = g.semester_id
          WHERE 1 = 1 ${filter.sql}
          GROUP BY g.student_id, g.subject_id, g.semester_id, g.academic_year_id
          ORDER BY stu.full_name ASC
          LIMIT 5000`,
        filter.args,
      );
      return NextResponse.json({ rows });
    }

    const rows = await queryAll(
      `SELECT g.id, g.student_id, stu.full_name AS student_name, stu.nis,
              g.subject_id, sub.name AS subject_name,
              g.class_id, cls.name AS class_name,
              g.semester_id, sem.name AS semester_name, g.academic_year_id,
              g.component_id, gc.name AS component_name, gc.weight,
              g.score, g.input_by, g.created_at, g.updated_at
         FROM grades g
         LEFT JOIN students stu ON stu.id = g.student_id
         LEFT JOIN subjects sub ON sub.id = g.subject_id
         LEFT JOIN classes cls ON cls.id = g.class_id
         LEFT JOIN semesters sem ON sem.id = g.semester_id
         LEFT JOIN grade_components gc ON gc.id = g.component_id
        WHERE 1 = 1 ${filter.sql}
        ORDER BY stu.full_name ASC, gc.sort_order ASC, gc.name ASC
        LIMIT 5000`,
      filter.args,
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Nilai belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("grades.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data nilai. Maksimal 200 siswa per pengiriman." },
      { status: 422 },
    );
  }
  const data = parsed.data;

  const [year, semester, subject] = await Promise.all([
    queryOne<{ id: string }>("SELECT id FROM academic_years WHERE id = ?", [data.academic_year_id]),
    queryOne<{ id: string; academic_year_id: string }>(
      "SELECT id, academic_year_id FROM semesters WHERE id = ?",
      [data.semester_id],
    ),
    queryOne<{ id: string }>("SELECT id FROM subjects WHERE id = ?", [data.subject_id]),
  ]);
  if (!year) return NextResponse.json({ error: "Tahun ajaran tidak ditemukan." }, { status: 422 });
  if (!semester) return NextResponse.json({ error: "Semester tidak ditemukan." }, { status: 422 });
  if (semester.academic_year_id !== data.academic_year_id) {
    return NextResponse.json(
      { error: "Semester tidak sesuai dengan tahun ajaran yang dipilih." },
      { status: 422 },
    );
  }
  if (!subject) return NextResponse.json({ error: "Mata pelajaran tidak ditemukan." }, { status: 422 });

  if (data.class_id) {
    const classRow = await queryOne<{ id: string }>("SELECT id FROM classes WHERE id = ?", [data.class_id]);
    if (!classRow) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 422 });
  }

  const components = await queryAll<{ id: string }>(
    `SELECT id FROM grade_components
      WHERE academic_year_id = ? AND semester_id = ? AND subject_id = ?`,
    [data.academic_year_id, data.semester_id, data.subject_id],
  );
  const validComponents = new Set(components.map((component) => component.id));
  for (const entry of data.entries) {
    for (const componentId of Object.keys(entry.scores)) {
      if (!validComponents.has(componentId)) {
        return NextResponse.json(
          { error: `Komponen nilai ${componentId} tidak sesuai dengan mapel, semester, atau tahun ajaran.` },
          { status: 422 },
        );
      }
    }
  }

  const studentIds = Array.from(new Set(data.entries.map((entry) => entry.student_id)));
  const placeholders = studentIds.map(() => "?").join(", ");
  const students = await queryAll<{ id: string }>(
    `SELECT id FROM students WHERE deleted_at IS NULL AND id IN (${placeholders})`,
    studentIds,
  );
  if (students.length !== studentIds.length) {
    return NextResponse.json({ error: "Ada data siswa yang tidak ditemukan." }, { status: 422 });
  }

  const scoreCount = data.entries.reduce(
    (total, entry) => total + Object.keys(entry.scores).length,
    0,
  );
  if (scoreCount === 0) {
    return NextResponse.json({ error: "Belum ada nilai yang diisi." }, { status: 422 });
  }

  const tx = await db.transaction("write");
  try {
    // SQLite menganggap NULL sebagai nilai unik yang berbeda, jadi bersihkan
    // baris lama tanpa komponen sebelum melakukan upsert.
    await tx.execute({
      sql: `DELETE FROM grades
             WHERE component_id IS NULL AND subject_id = ? AND semester_id = ?
               AND academic_year_id = ? AND student_id IN (${placeholders})`,
      args: [data.subject_id, data.semester_id, data.academic_year_id, ...studentIds],
    });

    const upsert = `INSERT INTO grades
        (id, student_id, subject_id, class_id, academic_year_id, semester_id,
         component_id, score, input_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      ON CONFLICT (student_id, subject_id, semester_id, component_id)
      DO UPDATE SET
        class_id = excluded.class_id,
        score = excluded.score,
        input_by = excluded.input_by,
        updated_at = datetime('now')`;

    for (const entry of data.entries) {
      for (const [componentId, score] of Object.entries(entry.scores)) {
        await tx.execute({
          sql: upsert,
          args: [
            crypto.randomUUID(),
            entry.student_id,
            data.subject_id,
            data.class_id ?? null,
            data.academic_year_id,
            data.semester_id,
            componentId,
            score,
            guard.user.id,
          ],
        });
      }
    }
    await tx.commit();
  } catch {
    await tx.rollback();
    return NextResponse.json({ error: "Gagal menyimpan nilai. Periksa kembali input Anda." }, { status: 500 });
  }

  await logAudit({
    userId: guard.user.id,
    action: "GRADE_BULK_UPSERT",
    module: "grades",
    entityType: "grade",
    detail: `${scoreCount} nilai disimpan untuk ${studentIds.length} siswa.`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ saved: scoreCount, students: studentIds.length });
}
