import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne, queryAll } from "@/lib/db";
import { idSchema, parseZodError } from "../../_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const correctionSchema = z.object({
  student_id: z.string().uuid("Siswa tidak valid."),
  status: z.enum(["present", "late", "sick", "permit", "absent"], {
    message: "Status presensi tidak valid.",
  }),
  reason: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(255, "Alasan maksimal 255 karakter.").nullable().optional(),
  ),
});

function invalidId() {
  return NextResponse.json({ error: "ID sesi tidak valid." }, { status: 400 });
}

export async function GET(_request: Request, { params }: Context) {
  const guard = await apiGuard("attendance.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  try {
    const session = await queryOne<{ id: string }>(
      "SELECT id FROM attendance_sessions WHERE id = ?",
      [id.data],
    );
    if (!session) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });

    const rows = await queryAll(
      `SELECT r.id, r.session_id, r.student_id, r.status, r.scanned_at, r.source,
              r.corrected_by, r.correction_reason,
              st.full_name AS student_name, st.nis,
              u.full_name AS corrected_by_name
         FROM attendance_records r
         JOIN students st ON st.id = r.student_id
         LEFT JOIN users u ON u.id = r.corrected_by
        WHERE r.session_id = ?
        ORDER BY st.full_name, st.nis
        LIMIT 500`,
      [id.data],
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Data presensi belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Context) {
  const guard = await apiGuard("attendance.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  const parsed = correctionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali koreksi presensi.", details: parseZodError(parsed.error) },
      { status: 422 },
    );
  }

  const data = parsed.data;
  try {
    const [session, student] = await Promise.all([
      queryOne<{ id: string; code: string }>(
        "SELECT id, code FROM attendance_sessions WHERE id = ?",
        [id.data],
      ),
      queryOne<{ id: string; full_name: string }>(
        "SELECT id, full_name FROM students WHERE id = ? AND deleted_at IS NULL",
        [data.student_id],
      ),
    ]);
    if (!session) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
    if (!student) return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });

    await execute(
      `INSERT INTO attendance_records
         (id, session_id, student_id, status, scanned_at, source, corrected_by, correction_reason)
       VALUES (?, ?, ?, ?, datetime('now'), 'manual', ?, ?)
       ON CONFLICT(session_id, student_id) DO UPDATE SET
         status = excluded.status,
         scanned_at = datetime('now'),
         source = 'manual',
         corrected_by = excluded.corrected_by,
         correction_reason = excluded.correction_reason`,
      [
        randomUUID(),
        id.data,
        data.student_id,
        data.status,
        guard.user.id,
        data.reason ?? null,
      ],
    );

    await logAudit({
      userId: guard.user.id,
      action: "ATTENDANCE_CORRECTION",
      module: "attendance",
      entityType: "attendance_session",
      entityId: id.data,
      detail: `Koreksi ${student.full_name} menjadi ${data.status} pada sesi ${session.code}.`,
      ipAddress: clientIp(request.headers),
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan koreksi presensi." }, { status: 500 });
  }
}
