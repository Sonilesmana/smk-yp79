import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const schema = z.object({ identifier: z.string().trim().min(1) });

/**
 * Permintaan reset disimpan sebagai token berlaku 1 jam.
 * Tidak ada email/WhatsApp yang dikirim sampai provider resmi dikonfigurasi.
 * Administrator dapat melihat dan memproses permintaan melalui dashboard.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Identifier wajib diisi." }, { status: 400 });
  }
  const { identifier } = parsed.data;
  const user = await queryOne<{ id: string; username: string }>(
    "SELECT id, username FROM users WHERE (username = ? OR email = ?) AND deleted_at IS NULL",
    [identifier, identifier],
  );

  if (user) {
    await execute(
      `INSERT INTO password_reset_requests
        (id, user_id, token, requested_from, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        user.id,
        crypto.randomUUID(),
        clientIp(request.headers),
        new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      ],
    );
    await logAudit({
      userId: user.id,
      action: "PASSWORD_RESET_REQUEST",
      module: "auth",
      entityType: "user",
      entityId: user.id,
      detail: "Permintaan reset password dibuat",
      ipAddress: clientIp(request.headers),
    });
  }

  return NextResponse.json({
    ok: true,
    message:
      "Jika akun ditemukan, permintaan reset password dicatat. Hubungi administrator sekolah untuk verifikasi identitas dan reset password.",
  });
}
