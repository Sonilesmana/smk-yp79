import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clientIp,
  createSession,
  logAudit,
  verifyPassword,
} from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { dashboardPath } from "@/lib/rbac";

export const runtime = "nodejs";

const schema = z.object({
  identifier: z.string().trim().min(1, "Username atau email wajib diisi."),
  password: z.string().min(1, "Password wajib diisi."),
});

type LoginUser = {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  password_hash: string;
  status: string;
  failed_login_count: number;
  locked_until: string | null;
  must_change_password: number;
};

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Username/email dan password wajib diisi." },
      { status: 400 },
    );
  }

  const tooManyFromIp = await queryOne<{ total: number }>(
    `SELECT COUNT(*) AS total FROM login_attempts
      WHERE ip_address = ? AND success = 0
        AND created_at > datetime('now', '-15 minutes')`,
    [ip ?? "unknown"],
  );
  if (Number(tooManyFromIp?.total ?? 0) >= 20) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit." },
      { status: 429 },
    );
  }

  const { identifier, password } = parsed.data;
  const user = await queryOne<LoginUser>(
    `SELECT id, username, email, full_name, role, password_hash, status,
            failed_login_count, locked_until, must_change_password
       FROM users
      WHERE (username = ? OR email = ?) AND deleted_at IS NULL`,
    [identifier, identifier],
  );

  const fail = async (status: number, error: string) => {
    await execute(
      `INSERT INTO login_attempts (id, attempt_key, username, ip_address, success)
       VALUES (?, ?, ?, ?, 0)`,
      [crypto.randomUUID(), `${identifier}:${ip ?? "unknown"}`, identifier, ip],
    );
    return NextResponse.json({ error }, { status });
  };

  if (!user || user.status !== "active") {
    return fail(401, "Username/email atau password tidak benar.");
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    return fail(429, "Akun sementara dikunci. Coba lagi dalam 15 menit.");
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    const nextCount = Number(user.failed_login_count ?? 0) + 1;
    if (nextCount >= 5) {
      await execute(
        `UPDATE users SET failed_login_count = 0, locked_until = ?, updated_at = datetime('now')
          WHERE id = ?`,
        [new Date(Date.now() + 15 * 60 * 1000).toISOString(), user.id],
      );
      return fail(429, "Akun dikunci selama 15 menit setelah 5 kali percobaan gagal.");
    }
    await execute(
      `UPDATE users SET failed_login_count = ?, updated_at = datetime('now') WHERE id = ?`,
      [nextCount, user.id],
    );
    return fail(401, "Username/email atau password tidak benar.");
  }

  await execute(
    `UPDATE users
        SET failed_login_count = 0, locked_until = NULL,
            last_login_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?`,
    [user.id],
  );
  await execute(
    `INSERT INTO login_attempts (id, attempt_key, username, ip_address, success)
     VALUES (?, ?, ?, ?, 1)`,
    [crypto.randomUUID(), `${identifier}:${ip ?? "unknown"}`, user.username, ip],
  );

  await createSession({
    sub: user.id,
    role: user.role,
    name: user.full_name,
    username: user.username,
  });
  await logAudit({
    userId: user.id,
    action: "LOGIN",
    module: "auth",
    entityType: "user",
    entityId: user.id,
    detail: "Login berhasil",
    ipAddress: ip,
  });

  return NextResponse.json({
    redirect: dashboardPath(user.role),
    mustChangePassword: Boolean(user.must_change_password),
  });
}
