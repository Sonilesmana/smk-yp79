import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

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

async function weightExceeded(data: Payload, excludeId = ""): Promise<boolean> {
  const row = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(weight), 0) AS total
       FROM grade_components
      WHERE academic_year_id = ? AND semester_id = ? AND subject_id = ? AND id <> ?`,
    [data.academic_year_id, data.semester_id, data.subject_id, excludeId],
  );
  const total = Math.round((Number(row?.total ?? 0) + data.weight) * 100) / 100;
  return total > 100;
}

export async function GET(request: Request) {
  const guard = await apiGuard("academic.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const where: string[] = [];
  const args: Value[] = [];
  for (const key of ["academic_year_id", "semester_id", "subject_id"] as const) {
    const value = (url.searchParams.get(key) || "").trim();
    if (value) {
      where.push(`gc.${key} = ?`);
      args.push(value.slice(0, 80));
    }
  }

  try {
    const rows = await queryAll(
      `SELECT gc.id, gc.academic_year_id, gc.semester_id, gc.subject_id,
              gc.name, gc.weight, gc.sort_order,
              ay.name AS academic_year_name, sem.name AS semester_name,
              sub.name AS subject_name
         FROM grade_components gc
         LEFT JOIN academic_years ay ON ay.id = gc.academic_year_id
         LEFT JOIN semesters sem ON sem.id = gc.semester_id
         LEFT JOIN subjects sub ON sub.id = gc.subject_id
        ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
        ORDER BY gc.sort_order ASC, gc.name ASC`,
      args,
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Komponen nilai belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("academic.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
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
  if (await weightExceeded(data)) {
    return NextResponse.json(
      { error: "Total bobot komponen untuk tahun, semester, dan mapel ini tidak boleh melebihi 100%." },
      { status: 409 },
    );
  }

  const id = crypto.randomUUID();
  try {
    await execute(
      `INSERT INTO grade_components
        (id, academic_year_id, semester_id, subject_id, name, weight, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.academic_year_id,
        data.semester_id,
        data.subject_id,
        data.name,
        data.weight,
        data.sort_order,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "GRADE_COMPONENT_CREATE",
      module: "grades",
      entityType: "grade_component",
      entityId: id,
      detail: `Komponen nilai ${data.name} ditambahkan (${data.weight}%).`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan komponen nilai." }, { status: 500 });
  }
}
