import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, getCurrentUser, hashPassword, logAudit, verifyPassword } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Password baru minimal 8 karakter." }, { status: 422 });
  }

  const { currentPassword, newPassword } = parsed.data;
  const row = await queryOne<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = ?",
    [user.id],
  );
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return NextResponse.json({ error: "Password saat ini tidak benar." }, { status: 401 });
  }

  await execute(
    `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now')
      WHERE id = ?`,
    [await hashPassword(newPassword), user.id],
  );
  await logAudit({
    userId: user.id,
    action: "PASSWORD_CHANGE",
    module: "auth",
    entityType: "user",
    entityId: user.id,
    detail: "Password akun diperbarui",
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ ok: true });
}
