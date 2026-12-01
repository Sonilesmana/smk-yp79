import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePublicContent } from "@/lib/revalidate";
import { hashPassword, clientIp, getCurrentUser, logAudit, createSession } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { hasAnyPermission, ROLES } from "@/lib/rbac";

export const runtime = "nodejs";

const schema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  email: z.email(),
  full_name: z.string().trim().min(2).max(120),
  role: z.string().refine((role) => ROLES.includes(role as (typeof ROLES)[number])),
  additional_roles: z
    .array(z.string().refine((role) => ROLES.includes(role as (typeof ROLES)[number])))
    .optional()
    .default([]),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!hasAnyPermission(user.roles, "users.manage")) {
    return NextResponse.json({ error: "Tidak memiliki hak akses." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali data akun." }, { status: 422 });
  }
  const data = parsed.data;

  const exists = await queryOne<{ id: string }>(
    "SELECT id FROM users WHERE username = ? OR email = ?",
    [data.username, data.email],
  );
  if (exists) {
    return NextResponse.json({ error: "Username atau email sudah digunakan." }, { status: 409 });
  }

  const id = crypto.randomUUID();
  const allRoles = [...new Set([data.role, ...data.additional_roles])];
  await execute(
    `INSERT INTO users
      (id, username, email, password_hash, full_name, role, status, must_change_password)
     VALUES (?, ?, ?, ?, ?, ?, 'active', 1)`,
    [id, data.username, data.email, await hashPassword(data.password), data.full_name, data.role],
  );
  for (const role of allRoles) {
    await execute(
      `INSERT OR IGNORE INTO user_roles (user_id, role, scope_type, scope_id)
       VALUES (?, ?, 'school', '')`,
      [id, role],
    );
  }
  await logAudit({
    userId: user.id,
    action: "USER_CREATE",
    module: "users",
    entityType: "user",
    entityId: id,
    detail: `Akun ${data.username} dibuat dengan peran ${data.role}`,
    ipAddress: clientIp(request.headers),
  });

  revalidatePublicContent();
  return NextResponse.json({ ok: true }, { status: 201 });
}
