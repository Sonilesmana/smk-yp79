import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const idSchema = z.string().trim().min(1).max(80);

const schema = z.object({
  academic_year_id: idSchema,
  semester_id: idSchema,
  subject_id: idSchema,
  name: z.string().trim().min(1).max(80),
  weight: z.number().min(0).max(100),
  sort_order: z.number().int().min(-10000).max(10000).default(0),
});

type Payload = z.infer<typeof schema>;

async function validateReferences(data: Payload): Promise<string | null> {
  const [year, semester, subject] = await Promise.all([
    queryOne<{ id: string }>("SELECT id FROM academic_years WHERE id = ?", [data.academic_year_id]),
    queryOne<{ id: string; academic_year_id: string }>(
      "SELECT id, academic_year_id FROM semesters WHERE id = ?",
      [data.semester_id],
    ),
    queryOne<{ id: string }>("SELECT id FROM subjects WHERE id = ?", [data.subject_id]),
  ]);
  if (!year) return "Tahun ajaran tidak ditemukan.";
  if (!semester) return "Semester tidak ditemukan.";
  if (semester.academic_year_id !== data.academic_year_id) {
    return "Semester tidak sesuai dengan tahun ajaran yang dipilih.";
  }
  if (!subject) return "Mata pelajaran tidak ditemukan.";
  return null;
}

export async function GET(_request: Request, { params }: Context) {
  const guard = await apiGuard("academic.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await params;
  const row = await queryOne(
    `SELECT gc.*, ay.name AS academic_year_name, sem.name AS semester_name, sub.name AS subject_name
       FROM grade_components gc
       LEFT JOIN academic_years ay ON ay.id = gc.academic_year_id
       LEFT JOIN semesters sem ON sem.id = gc.semester_id
       LEFT JOIN subjects sub ON sub.id = gc.subject_id
      WHERE gc.id = ?`,
    [id],
  );
  if (!row) return NextResponse.json({ error: "Komponen nilai tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const guard = await apiGuard("academic.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await params;

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM grade_components WHERE id = ?",
    [id],
  );
  if (!existing) {
    return NextResponse.json({ error: "Komponen nilai tidak ditemukan." }, { status: 404 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data komponen nilai." },
      { status: 422 },
    );
  }
  const data = parsed.data;

  const referenceError = await validateReferences(data);
  if (referenceError) return NextResponse.json({ error: referenceError }, { status: 422 });

  const totalRow = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(weight), 0) AS total
       FROM grade_components
      WHERE academic_year_id = ? AND semester_id = ? AND subject_id = ? AND id <> ?`,
    [data.academic_year_id, data.semester_id, data.subject_id, id],
  );
  const total = Math.round((Number(totalRow?.total ?? 0) + data.weight) * 100) / 100;
  if (total > 100) {
    return NextResponse.json(
      { error: "Total bobot komponen untuk tahun, semester, dan mapel ini tidak boleh melebihi 100%." },
      { status: 409 },
    );
  }

  try {
    await execute(
      `UPDATE grade_components
          SET academic_year_id = ?, semester_id = ?, subject_id = ?,
              name = ?, weight = ?, sort_order = ?
        WHERE id = ?`,
      [
        data.academic_year_id,
        data.semester_id,
        data.subject_id,
        data.name,
        data.weight,
        data.sort_order,
        id,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "GRADE_COMPONENT_UPDATE",
      module: "grades",
      entityType: "grade_component",
      entityId: id,
      detail: `Komponen nilai ${data.name} diperbarui (${data.weight}%).`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui komponen nilai." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const guard = await apiGuard("academic.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await params;
  const existing = await queryOne<{ name: string | null }>(
    "SELECT name FROM grade_components WHERE id = ?",
    [id],
  );
  if (!existing) {
    return NextResponse.json({ error: "Komponen nilai tidak ditemukan." }, { status: 404 });
  }

  try {
    await execute("DELETE FROM grade_components WHERE id = ?", [id]);
    await logAudit({
      userId: guard.user.id,
      action: "GRADE_COMPONENT_DELETE",
      module: "grades",
      entityType: "grade_component",
      entityId: id,
      detail: `Komponen nilai ${existing.name || id} dihapus.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus komponen nilai." }, { status: 500 });
  }
}
