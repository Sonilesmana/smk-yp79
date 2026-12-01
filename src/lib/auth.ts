import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { compare, hash } from "bcryptjs";
import { db, execute, queryAll, queryOne } from "@/lib/db";
import { hasAnyPermission, hasAnyRole } from "@/lib/rbac";
import type { AuthUser, SessionPayload } from "@/types";

export const SESSION_COOKIE = "smk_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET belum dikonfigurasi. Tambahkan variabel lingkungan di Vercel.",
    );
  }
  return new TextEncoder().encode(
    secret || "dev-only-secret-ganti-di-env-local-1234567890",
  );
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, 12);
}

export async function verifyPassword(password: string, hashed: string): Promise<boolean> {
  return compare(password, hashed);
}

export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || !payload.role) return null;
    return {
      sub: String(payload.sub),
      role: String(payload.role),
      name: String(payload.name ?? ""),
      username: String(payload.username ?? ""),
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await getSessionPayload();
  if (!session) return null;
  const user = await queryOne<AuthUser>(
    `SELECT id, username, email, full_name, role, status, must_change_password, last_login_at
       FROM users
      WHERE id = ? AND status = 'active' AND deleted_at IS NULL`,
    [session.sub],
  );
  if (!user) return null;

  let assigned: { role: string }[] = [];
  try {
    assigned = await queryAll<{ role: string }>(
      `SELECT role FROM user_roles WHERE user_id = ? ORDER BY role`,
      [user.id],
    );
  } catch {
    // Fallback untuk database produksi yang belum menjalankan migrasi multi-role.
    assigned = [];
  }
  const roles = assigned.length > 0 ? assigned.map((item) => item.role) : [user.role];
  if (!roles.includes(user.role)) roles.unshift(user.role);
  return { ...user, roles };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAnyRole(roles: string[]): Promise<AuthUser> {
  const user = await requireUser();
  if (!hasAnyRole(user.roles, roles)) {
    redirect("/dashboard?error=forbidden");
  }
  return user;
}

export async function requirePermission(permission: string): Promise<AuthUser> {
  const user = await requireUser();
  if (!hasAnyPermission(user.roles, permission)) {
    redirect("/dashboard?error=forbidden");
  }
  return user;
}

/** Guard untuk Route Handler: mengembalikan user atau respons error. */
export async function apiGuard(
  permission: string,
): Promise<{ user: AuthUser } | { status: number; error: string }> {
  const user = await getCurrentUser();
  if (!user) return { status: 401, error: "Belum login." };
  if (!hasAnyPermission(user.roles, permission)) {
    return { status: 403, error: "Tidak memiliki hak akses." };
  }
  return { user };
}

export async function logAudit(input: {
  userId?: string | null;
  action: string;
  module: string;
  entityType?: string;
  entityId?: string;
  detail?: string;
  ipAddress?: string | null;
}): Promise<void> {
  await execute(
    `INSERT INTO audit_logs
      (id, user_id, action, module, entity_type, entity_id, detail, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      input.userId ?? null,
      input.action,
      input.module,
      input.entityType ?? null,
      input.entityId ?? null,
      input.detail ?? null,
      input.ipAddress ?? null,
    ],
  );
}

export function clientIp(headers: Headers): string | null {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    null
  );
}

export { db };
