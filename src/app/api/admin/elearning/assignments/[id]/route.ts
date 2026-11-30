import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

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

export async function GET(_request: Request, { params }: Context) {
  const guard = await apiGuard("elearning.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await params;
  const row = await queryOne(
    `SELECT a.*, sub.name AS subject_name, cls.name AS class_name,
            t.full_name AS teacher_name, ay.name AS academic_year_name,
            sem.name AS semester_name
       FROM assignments a
       LEFT JOIN subjects sub ON sub.id = a.subject_id
       LEFT JOIN classes cls ON cls.id = a.class_id
       LEFT JOIN teachers t ON t.id = a.teacher_id
       LEFT JOIN academic_years ay ON ay.id = a.academic_year_id
       LEFT JOIN semesters sem ON sem.id = a.semester_id
      WHERE a.id = ?`,
    [id],
  );
  if (!row) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const guard = await apiGuard("elearning.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  if (guard.user.role === "siswa") {
    return NextResponse.json({ error: "Tidak memiliki hak akses." }, { status: 403 });
  }
  const { id } = await params;
  const existing = await queryOne<{ id: string }>("SELECT id FROM assignments WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali data tugas." }, { status: 422 });
  const data = parsed.data;
  const referenceError = await validateReferences(data);
  if (referenceError) return NextResponse.json({ error: referenceError }, { status: 422 });

  try {
    await execute(
      `UPDATE assignments
          SET title = ?, instructions = ?, subject_id = ?, class_id = ?, teacher_id = ?,
              academic_year_id = ?, semester_id = ?, due_at = ?, max_score = ?,
              allowed_file_types = ?, max_file_size = ?
        WHERE id = ?`,
      [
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
        id,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "ASSIGNMENT_UPDATE",
      module: "elearning",
      entityType: "assignment",
      entityId: id,
      detail: `Tugas ${data.title} diperbarui.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui tugas." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const guard = await apiGuard("elearning.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  if (guard.user.role === "siswa") {
    return NextResponse.json({ error: "Tidak memiliki hak akses." }, { status: 403 });
  }
  const { id } = await params;
  const existing = await queryOne<{ title: string | null }>(
    "SELECT title FROM assignments WHERE id = ?",
    [id],
  );
  if (!existing) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  try {
    await execute("DELETE FROM assignments WHERE id = ?", [id]);
    await logAudit({
      userId: guard.user.id,
      action: "ASSIGNMENT_DELETE",
      module: "elearning",
      entityType: "assignment",
      entityId: id,
      detail: `Tugas ${existing.title || id} dihapus.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus tugas." }, { status: 500 });
  }
}
