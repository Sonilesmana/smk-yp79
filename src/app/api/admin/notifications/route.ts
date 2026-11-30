import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { ROLES } from "@/lib/rbac";

export const runtime = "nodejs";

const sendSchema = z
  .object({
    user_id: z.string().trim().min(1).max(100).optional(),
    role: z
      .string()
      .trim()
      .refine((value) => ROLES.includes(value as (typeof ROLES)[number]), "Peran tidak dikenal.")
      .optional(),
    title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(120),
    body: z.string().trim().min(5, "Isi minimal 5 karakter.").max(2000),
    category: z.string().trim().min(1).max(40).optional(),
    link: z
      .string()
      .trim()
      .max(300)
      .refine(
        (value) => value === "" || /^(?:\/(?!\/)|https?:\/\/)/.test(value),
        "Tautan harus berupa jalur relatif atau URL http(s).",
      )
      .optional(),
  })
  .refine((data) => Boolean(data.user_id) !== Boolean(data.role), {
    path: ["user_id"],
    message: "Pilih salah satu: user_id atau role.",
  });

export async function GET(request: Request) {
  const guard = await apiGuard("users.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const category = (url.searchParams.get("category") || "").trim().slice(0, 40);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 20) || 20));

  const rows = await queryAll<Record<string, unknown>>(
    `SELECT n.id, n.title, n.body, n.category, n.link, n.is_read, n.created_at,
            u.id AS recipient_id, u.full_name AS recipient_name, u.username, u.role
       FROM notifications n
       JOIN users u ON u.id = n.user_id
      WHERE (? = '' OR n.category = ?)
      ORDER BY n.created_at DESC
      LIMIT ?`,
    [category, category, limit],
  );

  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const guard = await apiGuard("users.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = sendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali isi notifikasi.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }

  const data = parsed.data;
  const category = data.category || "umum";
  const link = data.link || null;
  let recipientIds: string[] = [];

  if (data.user_id) {
    const target = await queryOne<{ id: string }>(
      `SELECT id FROM users
        WHERE id = ? AND status = 'active' AND deleted_at IS NULL`,
      [data.user_id],
    );
    if (!target) {
      return NextResponse.json({ error: "Pengguna tujuan tidak ditemukan atau tidak aktif." }, { status: 404 });
    }
    recipientIds = [target.id];
  } else if (data.role) {
    const targets = await queryAll<{ id: string }>(
      `SELECT id FROM users
        WHERE role = ? AND status = 'active' AND deleted_at IS NULL`,
      [data.role],
    );
    recipientIds = targets.map((item) => item.id);
    if (recipientIds.length === 0) {
      return NextResponse.json({ error: "Tidak ada pengguna aktif dengan peran tersebut." }, { status: 404 });
    }
  }

  for (const recipientId of recipientIds) {
    await execute(
      `INSERT INTO notifications (id, user_id, title, body, category, link, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [crypto.randomUUID(), recipientId, data.title, data.body, category, link],
    );
  }

  await logAudit({
    userId: guard.user.id,
    action: "NOTIFICATION_CREATE",
    module: "notifications",
    entityType: "notification",
    entityId: data.user_id ?? data.role,
    detail: `Notifikasi "${data.title}" dikirim ke ${recipientIds.length} penerima (${data.user_id ? "pengguna" : `peran ${data.role}`}).`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ ok: true, sent: recipientIds.length }, { status: 201 });
}
