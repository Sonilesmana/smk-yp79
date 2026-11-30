import type { Value } from "@libsql/client";
import { z } from "zod";
import { queryOne } from "@/lib/db";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().uuid("ID tidak valid.").nullable().optional(),
);

const optionalRoom = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().max(80, "Ruang maksimal 80 karakter.").nullable().optional(),
);

export const scheduleSchema = z
  .object({
    class_id: z.string().uuid("Kelas tidak valid."),
    subject_id: z.string().uuid("Mata pelajaran tidak valid."),
    teacher_id: z.string().uuid("Guru tidak valid."),
    day_of_week: z.coerce.number().int().min(1, "Hari tidak valid.").max(6, "Hari tidak valid."),
    start_time: z.string().regex(timePattern, "Jam mulai harus format HH:MM."),
    end_time: z.string().regex(timePattern, "Jam selesai harus format HH:MM."),
    academic_year_id: optionalUuid,
    semester_id: optionalUuid,
    room: optionalRoom,
  })
  .refine((data) => toMinutes(data.end_time) > toMinutes(data.start_time), {
    message: "Jam selesai harus setelah jam mulai.",
    path: ["end_time"],
  });

export const scheduleQuerySchema = z.object({
  class_id: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().uuid().optional(),
  ),
  teacher_id: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().uuid().optional(),
  ),
  day_of_week: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().int().min(1).max(6).optional(),
  ),
  semester_id: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().uuid().optional(),
  ),
  q: z.string().trim().max(100).optional(),
});

export const idSchema = z.string().uuid("ID jadwal tidak valid.");

export function parseZodError(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!details[key]) details[key] = issue.message;
  }
  return details;
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function dayLabel(day: number): string {
  return ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][day] ?? `Hari ${day}`;
}

export const scheduleSelect = `
  SELECT s.id, s.class_id, s.subject_id, s.teacher_id, s.room, s.day_of_week,
         s.start_time, s.end_time, s.academic_year_id, s.semester_id, s.created_at,
         c.name AS class_name, su.name AS subject_name, t.full_name AS teacher_name,
         ay.name AS academic_year_name, sem.name AS semester_name
    FROM schedules s
    JOIN classes c ON c.id = s.class_id
    JOIN subjects su ON su.id = s.subject_id
    JOIN teachers t ON t.id = s.teacher_id
    LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
    LEFT JOIN semesters sem ON sem.id = s.semester_id
`;

type ScheduleInput = z.infer<typeof scheduleSchema>;

export async function validateScheduleReferences(
  data: ScheduleInput,
): Promise<Record<string, string>> {
  const [classRow, subjectRow, teacherRow, yearRow, semesterRow] = await Promise.all([
    queryOne<{ id: string }>("SELECT id FROM classes WHERE id = ?", [data.class_id]),
    queryOne<{ id: string }>("SELECT id FROM subjects WHERE id = ?", [data.subject_id]),
    queryOne<{ id: string }>(
      "SELECT id FROM teachers WHERE id = ? AND deleted_at IS NULL",
      [data.teacher_id],
    ),
    data.academic_year_id
      ? queryOne<{ id: string }>("SELECT id FROM academic_years WHERE id = ?", [
          data.academic_year_id,
        ])
      : Promise.resolve(null),
    data.semester_id
      ? queryOne<{ id: string; academic_year_id: string }>(
          "SELECT id, academic_year_id FROM semesters WHERE id = ?",
          [data.semester_id],
        )
      : Promise.resolve(null),
  ]);

  const details: Record<string, string> = {};
  if (!classRow) details.class_id = "Kelas tidak ditemukan.";
  if (!subjectRow) details.subject_id = "Mata pelajaran tidak ditemukan.";
  if (!teacherRow) details.teacher_id = "Guru tidak ditemukan.";
  if (data.academic_year_id && !yearRow) {
    details.academic_year_id = "Tahun ajaran tidak ditemukan.";
  }
  if (data.semester_id && !semesterRow) {
    details.semester_id = "Semester tidak ditemukan.";
  }
  if (
    data.semester_id &&
    data.academic_year_id &&
    semesterRow &&
    semesterRow.academic_year_id !== data.academic_year_id
  ) {
    details.semester_id = "Semester tidak sesuai dengan tahun ajaran.";
  }
  return details;
}

/** NULL academic_year diperlakukan sebagai satu bucket yang sama. */
export async function findScheduleConflict(
  data: ScheduleInput,
  excludeId = "",
): Promise<string | null> {
  const year = data.academic_year_id ?? null;
  const shared = [
    "(s.academic_year_id = ? OR (s.academic_year_id IS NULL AND ? IS NULL))",
    "s.day_of_week = ?",
    "s.start_time < ?",
    "s.end_time > ?",
    "s.id <> ?",
  ].join(" AND ");

  const classConflict = await queryOne<{
    start_time: string;
    end_time: string;
    class_name: string;
    subject_name: string;
  }>(
    `SELECT s.start_time, s.end_time, c.name AS class_name, su.name AS subject_name
       FROM schedules s
       JOIN classes c ON c.id = s.class_id
       JOIN subjects su ON su.id = s.subject_id
      WHERE s.class_id = ? AND ${shared}
      LIMIT 1`,
    [data.class_id, year, year, data.day_of_week, data.end_time, data.start_time, excludeId],
  );
  if (classConflict) {
    return `Kelas ${classConflict.class_name} sudah memiliki jadwal ${classConflict.subject_name} pada ${dayLabel(data.day_of_week)} ${classConflict.start_time}–${classConflict.end_time}.`;
  }

  const teacherConflict = await queryOne<{
    start_time: string;
    end_time: string;
    teacher_name: string;
    class_name: string;
    subject_name: string;
  }>(
    `SELECT s.start_time, s.end_time, t.full_name AS teacher_name,
            c.name AS class_name, su.name AS subject_name
       FROM schedules s
       JOIN classes c ON c.id = s.class_id
       JOIN subjects su ON su.id = s.subject_id
       JOIN teachers t ON t.id = s.teacher_id
      WHERE s.teacher_id = ? AND ${shared}
      LIMIT 1`,
    [data.teacher_id, year, year, data.day_of_week, data.end_time, data.start_time, excludeId],
  );
  if (teacherConflict) {
    return `Guru ${teacherConflict.teacher_name} sudah mengajar ${teacherConflict.subject_name} di kelas ${teacherConflict.class_name} pada ${dayLabel(data.day_of_week)} ${teacherConflict.start_time}–${teacherConflict.end_time}.`;
  }

  return null;
}

export function scheduleValues(data: ScheduleInput): Value[] {
  return [
    data.class_id,
    data.subject_id,
    data.teacher_id,
    data.room ?? null,
    data.day_of_week,
    data.start_time,
    data.end_time,
    data.academic_year_id ?? null,
    data.semester_id ?? null,
  ];
}
