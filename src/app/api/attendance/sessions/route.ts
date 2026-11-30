import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll } from "@/lib/db";
import {
  parseZodError,
  sessionCreateSchema,
  sessionQuerySchema,
  sessionSelect,
  uniqueSessionCode,
  validateSessionReferences,
} from "./_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await apiGuard("attendance.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const parsed = sessionQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Filter sesi tidak valid.", details: parseZodError(parsed.error) },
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
  if (filters.date_from) {
    conditions.push("s.session_date >= ?");
    args.push(filters.date_from);
  }
  if (filters.date_to) {
    conditions.push("s.session_date <= ?");
    args.push(filters.date_to);
  }
  if (filters.status) {
    conditions.push("s.status = ?");
    args.push(filters.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  try {
    const rows = await queryAll(
      `${sessionSelect} ${where}
       ORDER BY s.session_date DESC, s.start_time DESC, s.created_at DESC
       LIMIT 200`,
      args,
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Data sesi absensi belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("attendance.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = sessionCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data sesi.", details: parseZodError(parsed.error) },
      { status: 422 },
    );
  }

  const data = parsed.data;
  try {
    const { details, teacherId } = await validateSessionReferences(data, guard.user.id);
    if (Object.keys(details).length > 0) {
      return NextResponse.json(
        { error: "Periksa kembali data sesi.", details },
        { status: 422 },
      );
    }

    const code = await uniqueSessionCode();
    const id = randomUUID();
    await execute(
      `INSERT INTO attendance_sessions
         (id, code, class_id, subject_id, teacher_id, session_date,
          start_time, expires_at, mode, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '+' || ? || ' minutes'), ?, 'open', ?)`,
      [
        id,
        code,
        data.class_id,
        data.subject_id,
        teacherId,
        data.session_date,
        data.start_time,
        data.duration_minutes,
        data.mode,
        guard.user.id,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "ATTENDANCE_SESSION_CREATE",
      module: "attendance",
      entityType: "attendance_session",
      entityId: id,
      detail: `Sesi ${code} dibuat untuk ${data.session_date} ${data.start_time} (${data.mode}).`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, id, code }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal membuat sesi absensi." }, { status: 500 });
  }
}
