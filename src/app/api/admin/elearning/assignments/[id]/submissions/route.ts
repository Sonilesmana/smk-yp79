import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const idSchema = z.string().trim().min(1).max(80);

const fileUrlSchema = z
  .string()
  .trim()
  .min(1, "Tautan file wajib diisi.")
  .max(500)
  .refine(
    (value) =>
      !/\s/.test(value) &&
      !/^(javascript|data|vbscript|file):/i.test(value) &&
      (/^https?:\/\//i.test(value) || value.startsWith("/") || /^[A-Za-z0-9_./-]+$/.test(value)),
    "Tautan file harus berupa URL http(s) atau path teks.",
  );

const schema = z.object({
  assignment_id: idSchema,
  file_url: fileUrlSchema,
  note: z.string().trim().max(2000).optional().default(""),
});

export async function GET(_request: Request, { params }: Context) {
  const guard = await apiGuard("elearning.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await params;
  const assignment = await queryOne<{ id: string }>("SELECT id FROM assignments WHERE id = ?", [id]);
  if (!assignment) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  let extraWhere = "";
  const extraArgs: string[] = [];
  if (guard.user.role === "siswa") {
    extraWhere = "AND sub.student_id = (SELECT id FROM students WHERE user_id = ? AND deleted_at IS NULL LIMIT 1)";
    extraArgs.push(guard.user.id);
  }

  const rows = await queryAll(
    `SELECT sub.id, sub.assignment_id, sub.student_id, sub.file_url, sub.note,
            sub.submitted_at, sub.score, sub.feedback, sub.graded_by, sub.graded_at, sub.status,
            stu.full_name AS student_name, stu.nis, stu.class_id AS student_class_id,
            cls.name AS class_name, a.title AS assignment_title, a.max_score, a.due_at
       FROM assignment_submissions sub
       JOIN students stu ON stu.id = sub.student_id
       LEFT JOIN classes cls ON cls.id = stu.class_id
       LEFT JOIN assignments a ON a.id = sub.assignment_id
      WHERE sub.assignment_id = ? ${extraWhere}
      ORDER BY sub.submitted_at DESC, stu.full_name ASC`,
    [id, ...extraArgs],
  );
  return NextResponse.json({ rows });
}

export async function POST(request: Request, { params }: Context) {
  const guard = await apiGuard("elearning.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  // Siswa mengumpulkan tugasnya; admin diizinkan untuk keperluan pengujian.
  const allowedRoles = ["siswa", "super_admin", "admin_sekolah"];
  if (!allowedRoles.includes(guard.user.role)) {
    return NextResponse.json(
      { error: "Hanya siswa yang dapat mengumpulkan tugas." },
      { status: 403 },
    );
  }
  const { id } = await params;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali data pengumpulan tugas." }, { status: 422 });
  }
  const data = parsed.data;
  if (data.assignment_id !== id) {
    return NextResponse.json({ error: "Tugas tidak sesuai dengan alamat yang dituju." }, { status: 422 });
  }

  const student = await queryOne<{ id: string; class_id: string | null }>(
    `SELECT id, class_id FROM students
      WHERE user_id = ? AND deleted_at IS NULL`,
    [guard.user.id],
  );
  if (!student) {
    return NextResponse.json(
      { error: "Akun Anda belum terhubung dengan data siswa." },
      { status: 403 },
    );
  }

  const assignment = await queryOne<{ id: string; class_id: string | null; due_at: string | null; title: string }>(
    "SELECT id, class_id, due_at, title FROM assignments WHERE id = ?",
    [id],
  );
  if (!assignment) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

  if (assignment.class_id) {
    const enrolled = await queryOne<{ id: string }>(
      `SELECT s.id
         FROM students s
        WHERE s.id = ?
          AND (s.class_id = ? OR EXISTS (
            SELECT 1 FROM class_students cs
             WHERE cs.student_id = s.id AND cs.class_id = ? AND cs.left_at IS NULL
          ))`,
      [student.id, assignment.class_id, assignment.class_id],
    );
    if (!enrolled) {
      return NextResponse.json(
        { error: "Anda tidak terdaftar di kelas untuk tugas ini." },
        { status: 403 },
      );
    }
  }

  const due = assignment.due_at ? Date.parse(assignment.due_at) : Number.NaN;
  const late = Number.isFinite(due) && Date.now() > due;
  const baseNote = data.note || "";
  const note =
    late && !baseNote.startsWith("[Terlambat]")
      ? `[Terlambat] ${baseNote || "Dikumpulkan setelah tenggat."}`
      : baseNote || null;

  try {
    await execute(
      `INSERT INTO assignment_submissions
        (id, assignment_id, student_id, file_url, note, submitted_at, status)
       VALUES (?, ?, ?, ?, ?, datetime('now'), 'submitted')
       ON CONFLICT (assignment_id, student_id)
       DO UPDATE SET
         file_url = excluded.file_url,
         note = excluded.note,
         submitted_at = datetime('now'),
         status = 'submitted',
         score = NULL,
         feedback = NULL,
         graded_by = NULL,
         graded_at = NULL`,
      [crypto.randomUUID(), id, student.id, data.file_url, note],
    );
    const submission = await queryOne<{ id: string }>(
      "SELECT id FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?",
      [id, student.id],
    );
    await logAudit({
      userId: guard.user.id,
      action: "ASSIGNMENT_SUBMIT",
      module: "elearning",
      entityType: "assignment_submission",
      entityId: submission?.id ?? id,
      detail: `Tugas ${assignment.title} dikumpulkan${late ? " (terlambat)" : ""}.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, id: submission?.id ?? null, late });
  } catch {
    return NextResponse.json({ error: "Gagal mengumpulkan tugas." }, { status: 500 });
  }
}
