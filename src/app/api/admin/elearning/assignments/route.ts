import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const idSchema = z.string().trim().min(1).max(80);
const optionalId = idSchema.nullable().optional();

const dueAtSchema = z
  .string()
  .trim()
  .max(40)
  .refine(
    (value) =>
      !value ||
      (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value) &&
        !Number.isNaN(Date.parse(value))),
    "Tenggat harus berupa ISO datetime atau YYYY-MM-DDTHH:MM.",
  );

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  instructions: z.string().trim().max(5000).nullable().optional(),
  subject_id: optionalId,
  class_id: optionalId,
  teacher_id: optionalId,
  academic_year_id: optionalId,
  semester_id: optionalId,
  due_at: dueAtSchema.nullable().optional(),
  max_score: z.number().int().min(1).max(1000).default(100),
  allowed_file_types: z.string().trim().max(200).nullable().optional(),
  max_file_size: z.number().int().min(0).nullable().optional(),
});

type Payload = z.infer<typeof schema>;

const referenceMap = {
  subject_id: "subjects",
  class_id: "classes",
  teacher_id: "teachers",
  academic_year_id: "academic_years",
  semester_id: "semesters",
} as const;

async function validateReferences(data: Payload): Promise<string | null> {
  for (const [field, table] of Object.entries(referenceMap)) {
    const value = data[field as keyof typeof referenceMap];
    if (!value) continue;
    // `table` berasal dari peta tetap di kode, bukan dari input pengguna.
    const row = await queryOne<{ id: string }>(`SELECT id FROM ${table} WHERE id = ?`, [value]);
    if (!row) return `${field.replace("_id", "")} tidak ditemukan.`;
  }
  if (data.semester_id && data.academic_year_id) {
    const semester = await queryOne<{ academic_year_id: string }>(
      "SELECT academic_year_id FROM semesters WHERE id = ?",
      [data.semester_id],
    );
    if (semester && semester.academic_year_id !== data.academic_year_id) {
      return "Semester tidak sesuai dengan tahun ajaran yang dipilih.";
    }
  }
  return null;
}

export async function GET(request: Request) {
  const guard = await apiGuard("elearning.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const where: string[] = [];
  const args: Value[] = [];
  for (const key of Object.keys(referenceMap)) {
    const value = (url.searchParams.get(key) || "").trim();
    if (value) {
      where.push(`a.${key} = ?`);
      args.push(value.slice(0, 80));
    }
  }
  const studentId = (url.searchParams.get("student_id") || "").trim();
  if (studentId) {
    where.push(`(a.class_id IS NULL OR a.class_id IN (
      SELECT class_id FROM students WHERE id = ?
      UNION SELECT class_id FROM class_students WHERE student_id = ? AND left_at IS NULL
    ))`);
    args.push(studentId.slice(0, 80), studentId.slice(0, 80));
  }

  try {
    const rows = await queryAll(
      `SELECT a.*, sub.name AS subject_name, cls.name AS class_name,
              t.full_name AS teacher_name, ay.name AS academic_year_name,
              sem.name AS semester_name,
              (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submission_count
         FROM assignments a
         LEFT JOIN subjects sub ON sub.id = a.subject_id
         LEFT JOIN classes cls ON cls.id = a.class_id
         LEFT JOIN teachers t ON t.id = a.teacher_id
         LEFT JOIN academic_years ay ON ay.id = a.academic_year_id
         LEFT JOIN semesters sem ON sem.id = a.semester_id
        ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
        ORDER BY a.due_at ASC, a.created_at DESC
        LIMIT 1000`,
      args,
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Tugas belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("elearning.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  if (guard.user.role === "siswa") {
    return NextResponse.json({ error: "Tidak memiliki hak akses." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali data tugas." }, { status: 422 });
  }
  const data = parsed.data;
  const referenceError = await validateReferences(data);
  if (referenceError) return NextResponse.json({ error: referenceError }, { status: 422 });

  const id = crypto.randomUUID();
  try {
    await execute(
      `INSERT INTO assignments
        (id, title, instructions, subject_id, class_id, teacher_id,
         academic_year_id, semester_id, due_at, max_score,
         allowed_file_types, max_file_size, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        id,
        data.title,
        data.instructions ?? null,
        data.subject_id ?? null,
        data.class_id ?? null,
        data.teacher_id ?? null,
        data.academic_year_id ?? null,
        data.semester_id ?? null,
        data.due_at || null,
        data.max_score,
        data.allowed_file_types ?? null,
        data.max_file_size ?? null,
        guard.user.id,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "ASSIGNMENT_CREATE",
      module: "elearning",
      entityType: "assignment",
      entityId: id,
      detail: `Tugas ${data.title} ditambahkan.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan tugas." }, { status: 500 });
  }
}
