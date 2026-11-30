import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, getCurrentUser, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkInSchema = z.object({
  code: z
    .string()
    .trim()
    .min(6, "Kode sesi minimal 6 karakter.")
    .max(32, "Kode sesi maksimal 32 karakter.")
    .regex(/^[A-Za-z0-9]+$/, "Kode sesi hanya boleh huruf dan angka.")
    .transform((value) => value.toUpperCase()),
  token: z
    .string()
    .trim()
    .uuid("Token QR tidak valid.")
    .transform((value) => value.toLowerCase()),
});

type SessionRow = {
  id: string;
  code: string;
  class_id: string | null;
  subject_id: string | null;
  session_date: string;
  start_time: string;
  mode: "scan_card" | "session_qr";
  status: string;
  class_name: string | null;
  subject_name: string | null;
};

type StudentRow = { id: string; full_name: string; class_id: string | null };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Silakan login terlebih dahulu.", 401);

  const parsed = checkInSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return error("Periksa kode sesi dan token QR yang dimasukkan.", 422);
  }

  const { code, token } = parsed.data;
  try {
    const session = await queryOne<SessionRow>(
      `SELECT s.id, s.code, s.class_id, s.subject_id, s.session_date, s.start_time,
              s.mode, s.status, c.name AS class_name, su.name AS subject_name
         FROM attendance_sessions s
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN subjects su ON su.id = s.subject_id
        WHERE s.code = ? AND s.status = 'open' AND s.expires_at > datetime('now')
        LIMIT 1`,
      [code],
    );
    if (!session) {
      return error("Kode sesi tidak ditemukan, sudah ditutup, atau sudah kedaluwarsa.", 404);
    }

    const student = await queryOne<StudentRow>(
      `SELECT id, full_name, class_id
         FROM students
        WHERE qr_token = ? AND deleted_at IS NULL
        LIMIT 1`,
      [token],
    );
    if (!student) return error("Token QR siswa tidak ditemukan.", 404);

    const membership = await queryOne<{ ok: number }>(
      `SELECT CASE
          WHEN ? IS NOT NULL AND
               (s.class_id = ? OR EXISTS (
                 SELECT 1 FROM class_students cs
                  WHERE cs.student_id = s.id
                    AND cs.class_id = ?
                    AND cs.left_at IS NULL
               ))
          THEN 1 ELSE 0 END AS ok
         FROM students s
        WHERE s.id = ?`,
      [session.class_id, session.class_id, session.class_id, student.id],
    );
    if (!membership?.ok) {
      return error("Siswa tidak terdaftar di kelas pada sesi ini.", 403);
    }

    const timing = await queryOne<{ is_late: number }>(
      `SELECT CASE
          WHEN julianday('now') > julianday(? || ' ' || ?) + 10.0 / 1440
          THEN 1 ELSE 0 END AS is_late`,
      [session.session_date, session.start_time],
    );
    const status = timing?.is_late ? "late" : "present";

    await execute(
      `INSERT INTO attendance_records
         (id, session_id, student_id, status, scanned_at, source)
       VALUES (?, ?, ?, ?, datetime('now'), ?)
       ON CONFLICT(session_id, student_id) DO UPDATE SET
         status = CASE
           WHEN attendance_records.status = 'present' THEN 'present'
           ELSE excluded.status
         END,
         scanned_at = datetime('now'),
         source = excluded.source`,
      [crypto.randomUUID(), session.id, student.id, status, session.mode],
    );

    const record = await queryOne<{ status: string }>(
      "SELECT status FROM attendance_records WHERE session_id = ? AND student_id = ?",
      [session.id, student.id],
    );
    const finalStatus = record?.status ?? status;

    await logAudit({
      userId: user.id,
      action: "ATTENDANCE_CHECKIN",
      module: "attendance",
      entityType: "attendance_session",
      entityId: session.id,
      detail: `${student.full_name} tercatat ${finalStatus === "present" ? "hadir" : "terlambat"} melalui input manual.`,
      ipAddress: clientIp(request.headers),
    });
    revalidatePublicContent();

    return NextResponse.json({
      ok: true,
      studentName: student.full_name,
      status: finalStatus,
      session: {
        id: session.id,
        code: session.code,
        session_date: session.session_date,
        start_time: session.start_time,
        class_name: session.class_name,
        subject_name: session.subject_name,
      },
    });
  } catch {
    return error("Gagal memproses presensi. Coba lagi.", 500);
  }
}
