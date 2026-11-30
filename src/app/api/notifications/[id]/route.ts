import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { execute } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });

  const { id } = await params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Identitas notifikasi tidak valid." }, { status: 400 });
  }

  const result = await execute(
    "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
    [id, user.id],
  );
  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "Notifikasi tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
