import { NextResponse } from "next/server";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { idSchema, parseZodError, sessionPatchSchema, sessionSelect } from "../_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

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
    const row = await queryOne(`${sessionSelect} WHERE s.id = ?`, [id.data]);
    if (!row) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ row });
  } catch {
    return NextResponse.json({ error: "Data sesi absensi belum tersedia." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const guard = await apiGuard("attendance.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  const parsed = sessionPatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali perubahan sesi.", details: parseZodError(parsed.error) },
      { status: 422 },
    );
  }

  try {
    const session = await queryOne<{ id: string; status: string; code: string }>(
      "SELECT id, status, code FROM attendance_sessions WHERE id = ?",
      [id.data],
    );
    if (!session) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });

    let action = "ATTENDANCE_SESSION_UPDATE";
    let detail = "Sesi diperbarui.";
    let changed = true;

    if (parsed.data.status === "closed") {
      if (session.status === "closed") {
        changed = false;
      } else {
        await execute("UPDATE attendance_sessions SET status = 'closed' WHERE id = ?", [id.data]);
        action = "ATTENDANCE_SESSION_CLOSE";
        detail = `Sesi ${session.code} ditutup.`;
      }
    } else {
      if (session.status === "closed") {
        return NextResponse.json(
          { error: "Sesi sudah ditutup dan tidak dapat diperpanjang." },
          { status: 409 },
        );
      }
      const minutes = parsed.data.extend_minutes ?? 0;
      await execute(
        `UPDATE attendance_sessions
            SET status = 'open',
                expires_at = CASE
                  WHEN julianday(expires_at) > julianday('now')
                    THEN datetime(expires_at, '+' || ? || ' minutes')
                  ELSE datetime('now', '+' || ? || ' minutes')
                END
          WHERE id = ?`,
        [minutes, minutes, id.data],
      );
      action = "ATTENDANCE_SESSION_EXTEND";
      detail = `Sesi ${session.code} diperpanjang ${minutes} menit.`;
    }

    if (changed) {
      await logAudit({
        userId: guard.user.id,
        action,
        module: "attendance",
        entityType: "attendance_session",
        entityId: id.data,
        detail,
        ipAddress: clientIp(request.headers),
      });
    }

    const row = await queryOne(`${sessionSelect} WHERE s.id = ?`, [id.data]);
    return NextResponse.json({ ok: true, row });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui sesi." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const guard = await apiGuard("attendance.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return invalidId();

  try {
    const session = await queryOne<{ id: string; code: string }>(
      "SELECT id, code FROM attendance_sessions WHERE id = ?",
      [id.data],
    );
    if (!session) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });

    const record = await queryOne<{ id: string }>(
      "SELECT id FROM attendance_records WHERE session_id = ? LIMIT 1",
      [id.data],
    );
    if (record) {
      return NextResponse.json(
        { error: "Sesi memiliki catatan presensi dan tidak dapat dihapus." },
        { status: 409 },
      );
    }

    await execute("DELETE FROM attendance_sessions WHERE id = ?", [id.data]);
    await logAudit({
      userId: guard.user.id,
      action: "ATTENDANCE_SESSION_DELETE",
      module: "attendance",
      entityType: "attendance_session",
      entityId: id.data,
      detail: `Sesi ${session.code} dihapus.`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus sesi." }, { status: 500 });
  }
}
