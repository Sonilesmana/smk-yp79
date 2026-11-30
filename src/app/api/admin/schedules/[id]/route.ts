import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import {
  dayLabel,
  findScheduleConflict,
  idSchema,
  parseZodError,
  scheduleSchema,
  scheduleSelect,
  scheduleValues,
  validateScheduleReferences,
} from "../_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function invalidId() {
  return NextResponse.json({ error: "ID jadwal tidak valid." }, { status: 400 });
}

export async function GET(_request: Request, { params }: Context) {
  const guard = await apiGuard("schedule.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  try {
    const row = await queryOne(`${scheduleSelect} WHERE s.id = ?`, [id.data]);
    if (!row) return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ row });
  } catch {
    return NextResponse.json({ error: "Data jadwal belum tersedia." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Context) {
  const guard = await apiGuard("schedule.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  const parsed = scheduleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data jadwal.", details: parseZodError(parsed.error) },
      { status: 422 },
    );
  }

  const data = parsed.data;
  try {
    const existing = await queryOne<{ id: string }>("SELECT id FROM schedules WHERE id = ?", [
      id.data,
    ]);
    if (!existing) return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });

    const referenceErrors = await validateScheduleReferences(data);
    if (Object.keys(referenceErrors).length > 0) {
      return NextResponse.json(
        { error: "Periksa kembali data jadwal.", details: referenceErrors },
        { status: 422 },
      );
    }

    const conflict = await findScheduleConflict(data, id.data);
    if (conflict) return NextResponse.json({ error: conflict }, { status: 409 });

    const values: Value[] = [...scheduleValues(data), id.data];
    await execute(
      `UPDATE schedules
          SET class_id = ?, subject_id = ?, teacher_id = ?, room = ?, day_of_week = ?,
              start_time = ?, end_time = ?, academic_year_id = ?, semester_id = ?
        WHERE id = ?`,
      values,
    );
    await logAudit({
      userId: guard.user.id,
      action: "SCHEDULE_UPDATE",
      module: "schedule",
      entityType: "schedule",
      entityId: id.data,
      detail: `Jadwal diperbarui menjadi ${dayLabel(data.day_of_week)} ${data.start_time}–${data.end_time}.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui jadwal." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const guard = await apiGuard("schedule.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  try {
    const existing = await queryOne<{ id: string }>("SELECT id FROM schedules WHERE id = ?", [
      id.data,
    ]);
    if (!existing) return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });

    await execute("DELETE FROM schedules WHERE id = ?", [id.data]);
    await logAudit({
      userId: guard.user.id,
      action: "SCHEDULE_DELETE",
      module: "schedule",
      entityType: "schedule",
      entityId: id.data,
      detail: "Jadwal dihapus.",
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus jadwal." }, { status: 500 });
  }
}
