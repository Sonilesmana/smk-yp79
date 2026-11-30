import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const idSchema = z.string().trim().min(1).max(80);
const optionalId = idSchema.nullable().optional();

/** Hanya menerima URL http(s) atau path teks; tidak ada unggahan file. */
const fileUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) =>
      !value ||
      (/\s/.test(value) === false &&
        !/^(javascript|data|vbscript|file):/i.test(value) &&
        (/^https?:\/\//i.test(value) || value.startsWith("/") || /^[A-Za-z0-9_./-]+$/.test(value))),
    "Tautan file harus berupa URL http(s) atau path teks.",
  );

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  file_url: fileUrlSchema.nullable().optional(),
  file_type: z.string().trim().max(50).nullable().optional(),
  file_size: z.number().int().min(0).nullable().optional(),
  subject_id: optionalId,
  class_id: optionalId,
  teacher_id: optionalId,
  academic_year_id: optionalId,
  semester_id: optionalId,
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
      where.push(`m.${key} = ?`);
      args.push(value.slice(0, 80));
    }
  }
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (q) {
    where.push("(m.title LIKE ? OR COALESCE(m.description, '') LIKE ?)");
    args.push(`%${q}%`, `%${q}%`);
  }

  try {
    const rows = await queryAll(
      `SELECT m.*, sub.name AS subject_name, cls.name AS class_name,
              t.full_name AS teacher_name, ay.name AS academic_year_name,
              sem.name AS semester_name
         FROM learning_materials m
         LEFT JOIN subjects sub ON sub.id = m.subject_id
         LEFT JOIN classes cls ON cls.id = m.class_id
         LEFT JOIN teachers t ON t.id = m.teacher_id
         LEFT JOIN academic_years ay ON ay.id = m.academic_year_id
         LEFT JOIN semesters sem ON sem.id = m.semester_id
        ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
        ORDER BY m.created_at DESC
        LIMIT 1000`,
      args,
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Materi belum tersedia." }, { status: 500 });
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
    return NextResponse.json(
      { error: "Periksa kembali data materi pembelajaran." },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const referenceError = await validateReferences(data);
  if (referenceError) return NextResponse.json({ error: referenceError }, { status: 422 });

  const id = crypto.randomUUID();
  try {
    await execute(
      `INSERT INTO learning_materials
        (id, title, description, file_url, file_type, file_size,
         subject_id, class_id, teacher_id, academic_year_id, semester_id,
         uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        id,
        data.title,
        data.description ?? null,
        data.file_url || null,
        data.file_type ?? null,
        data.file_size ?? null,
        data.subject_id ?? null,
        data.class_id ?? null,
        data.teacher_id ?? null,
        data.academic_year_id ?? null,
        data.semester_id ?? null,
        guard.user.id,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "LEARNING_MATERIAL_CREATE",
      module: "elearning",
      entityType: "learning_material",
      entityId: id,
      detail: `Materi ${data.title} ditambahkan.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan materi pembelajaran." }, { status: 500 });
  }
}
