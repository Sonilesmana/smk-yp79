import { randomBytes } from "node:crypto";
import { z } from "zod";
import { queryOne } from "@/lib/db";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const dateString = z.string().regex(datePattern, "Tanggal harus format YYYY-MM-DD.").refine(
  (value) => !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()),
  "Tanggal tidak valid.",
);

const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().uuid("ID tidak valid.").nullable().optional(),
);

const optionalQueryUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().uuid().optional(),
);

const optionalQueryDate = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  dateString.optional(),
);

export const sessionCreateSchema = z.object({
  class_id: z.string().uuid("Kelas tidak valid."),
  subject_id: z.string().uuid("Mata pelajaran tidak valid."),
  session_date: dateString,
  start_time: z.string().regex(timePattern, "Jam mulai harus format HH:MM."),
  duration_minutes: z.coerce.number().int().min(5, "Durasi minimal 5 menit.").max(240, "Durasi maksimal 240 menit."),
  mode: z.enum(["scan_card", "session_qr"]).default("session_qr"),
  teacher_id: optionalUuid,
});

export const sessionPatchSchema = z
  .object({
    status: z.literal("closed").optional(),
    extend_minutes: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.coerce.number().int().min(1, "Perpanjangan minimal 1 menit.").max(240, "Perpanjangan maksimal 240 menit.").optional(),
    ),
  })
  .refine(
    (data) => (data.status === "closed") !== (data.extend_minutes !== undefined),
    {
      message: "Pilih salah satu: tutup sesi atau perpanjang masa berlaku.",
      path: ["status"],
    },
  );

export const sessionQuerySchema = z
  .object({
    class_id: optionalQueryUuid,
    date_from: optionalQueryDate,
    date_to: optionalQueryDate,
    status: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.enum(["open", "closed", "expired"]).optional(),
    ),
  })
  .refine(
    (data) => !data.date_from || !data.date_to || data.date_from <= data.date_to,
    { message: "Tanggal akhir tidak boleh sebelum tanggal mulai.", path: ["date_to"] },
  );

export const idSchema = z.string().uuid("ID sesi tidak valid.");

export function parseZodError(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!details[key]) details[key] = issue.message;
  }
  return details;
}

export const sessionSelect = `
  SELECT s.*, c.name AS class_name, su.name AS subject_name,
         t.full_name AS teacher_name, u.full_name AS created_by_name,
         (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = s.id) AS record_count
    FROM attendance_sessions s
    LEFT JOIN classes c ON c.id = s.class_id
    LEFT JOIN subjects su ON su.id = s.subject_id
    LEFT JOIN teachers t ON t.id = s.teacher_id
    LEFT JOIN users u ON u.id = s.created_by
`;

export async function uniqueSessionCode(): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = randomBytes(4).toString("hex").toUpperCase();
    const existing = await queryOne<{ id: string }>(
      "SELECT id FROM attendance_sessions WHERE code = ?",
      [code],
    );
    if (!existing) return code;
  }
  throw new Error("Gagal membuat kode sesi unik.");
}

type SessionReferenceInput = {
  class_id: string;
  subject_id: string;
  teacher_id?: string | null;
};

export async function validateSessionReferences(
  data: SessionReferenceInput,
  userId: string,
): Promise<{ details: Record<string, string>; teacherId: string | null }> {
  const [classRow, subjectRow] = await Promise.all([
    queryOne<{ id: string }>("SELECT id FROM classes WHERE id = ?", [data.class_id]),
    queryOne<{ id: string }>("SELECT id FROM subjects WHERE id = ?", [data.subject_id]),
  ]);

  const details: Record<string, string> = {};
  if (!classRow) details.class_id = "Kelas tidak ditemukan.";
  if (!subjectRow) details.subject_id = "Mata pelajaran tidak ditemukan.";

  let teacherId = data.teacher_id ?? null;
  if (teacherId) {
    const teacher = await queryOne<{ id: string }>(
      "SELECT id FROM teachers WHERE id = ? AND deleted_at IS NULL",
      [teacherId],
    );
    if (!teacher) {
      details.teacher_id = "Guru tidak ditemukan.";
      teacherId = null;
    }
  } else {
    const linked = await queryOne<{ id: string }>(
      "SELECT id FROM teachers WHERE user_id = ? AND deleted_at IS NULL LIMIT 1",
      [userId],
    );
    teacherId = linked?.id ?? null;
  }

  return { details, teacherId };
}
