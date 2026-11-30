import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll } from "@/lib/db";
import {
  dayLabel,
  findScheduleConflict,
  parseZodError,
  scheduleQuerySchema,
  scheduleSchema,
  scheduleSelect,
  scheduleValues,
  validateScheduleReferences,
} from "./_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await apiGuard("schedule.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const parsed = scheduleQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Filter jadwal tidak valid.", details: parseZodError(parsed.error) },
      { status: 422 },
    );
  }

  const filters = parsed.data;
  const conditions: string[] = [];
  const args: Value[] = [];

  if (filters.class_id) {
    conditions.push("s.class_id = ?");
    args.push(filters.class_id);
  }
  if (filters.teacher_id) {
    conditions.push("s.teacher_id = ?");
    args.push(filters.teacher_id);
  }
  if (filters.day_of_week !== undefined) {
    conditions.push("s.day_of_week = ?");
    args.push(filters.day_of_week);
  }
  if (filters.semester_id) {
    conditions.push("s.semester_id = ?");
    args.push(filters.semester_id);
  }
  if (filters.q) {
    conditions.push(
      "(c.name LIKE ? OR su.name LIKE ? OR t.full_name LIKE ? OR COALESCE(s.room, '') LIKE ?)",
    );
    for (let index = 0; index < 4; index += 1) args.push(`%${filters.q}%`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  try {
    const rows = await queryAll(
      `${scheduleSelect} ${where}
       ORDER BY s.day_of_week, s.start_time, c.name, s.end_time
       LIMIT 200`,
      args,
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Data jadwal belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("schedule.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = scheduleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data jadwal.", details: parseZodError(parsed.error) },
      { status: 422 },
    );
  }

  const data = parsed.data;
  try {
    const referenceErrors = await validateScheduleReferences(data);
    if (Object.keys(referenceErrors).length > 0) {
      return NextResponse.json(
        { error: "Periksa kembali data jadwal.", details: referenceErrors },
        { status: 422 },
      );
    }

    const conflict = await findScheduleConflict(data);
    if (conflict) return NextResponse.json({ error: conflict }, { status: 409 });

    const id = randomUUID();
    await execute(
      `INSERT INTO schedules
         (id, class_id, subject_id, teacher_id, room, day_of_week,
          start_time, end_time, academic_year_id, semester_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, ...scheduleValues(data)],
    );
    await logAudit({
      userId: guard.user.id,
      action: "SCHEDULE_CREATE",
      module: "schedule",
      entityType: "schedule",
      entityId: id,
      detail: `Jadwal ${dayLabel(data.day_of_week)} ${data.start_time}–${data.end_time} dibuat.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan jadwal." }, { status: 500 });
  }
}
