import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, hashPassword, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const runtime = "nodejs";

const schema = z.object({
  resource: z.enum(["students", "teachers", "parents"]),
  ids: z.array(z.string().uuid()).optional(),
});

type SourceRow = {
  id: string;
  full_name: string;
  email: string | null;
  nis?: string | null;
  nip?: string | null;
  user_id: string | null;
  [key: string]: string | null | undefined;
};

const CONFIG: Record<
  string,
  {
    table: string;
    role: string;
    prefix: string;
    permission: string;
    identityColumn: string | null;
    extraWhere: string;
  }
> = {
  students: {
    table: "students",
    role: "siswa",
    prefix: "siswa",
    permission: "students.view",
    identityColumn: "nis",
    extraWhere: "AND deleted_at IS NULL",
  },
  teachers: {
    table: "teachers",
    role: "guru",
    prefix: "guru",
    permission: "teachers.view",
    identityColumn: "nip",
    extraWhere: "AND deleted_at IS NULL",
  },
  parents: {
    table: "parents",
    role: "orang_tua",
    prefix: "ortu",
    permission: "parents.view",
    identityColumn: null,
    extraWhere: "",
  },
};

function slug(value: string | null | undefined, max = 16): string {
  return (value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, max);
}

async function uniqueUsername(base: string): Promise<string> {
  let candidate = base;
  let suffix = 1;
  while (await queryOne<{ id: string }>("SELECT id FROM users WHERE username = ?", [candidate])) {
    candidate = `${base}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function POST(request: Request) {
  const guard = await apiGuard("users.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Jenis data tidak valid." }, { status: 422 });
  }
  const { resource, ids } = parsed.data;
  const config = CONFIG[resource];
  if (!hasAnyPermission(guard.user.roles, config.permission)) {
    return NextResponse.json({ error: "Tidak memiliki hak akses ke data ini." }, { status: 403 });
  }

  const filter = ids && ids.length > 0 ? `AND id IN (${ids.map(() => "?").join(", ")})` : "";
  const identitySelect = config.identityColumn ? `, ${config.identityColumn}` : "";
  const rows = await queryAll<SourceRow>(
    `SELECT id, full_name, email${identitySelect}, user_id FROM ${config.table}
      WHERE user_id IS NULL ${config.extraWhere} ${filter} LIMIT 500`,
    ids ?? [],
  );

  const credentials: { name: string; username: string; password: string }[] = [];

  for (const row of rows) {
    const identity = config.identityColumn
      ? (row[config.identityColumn] as string | null)
      : null;
    const base = `${config.prefix}-${slug(identity || row.full_name) || crypto.randomUUID().slice(0, 8)}`;
    const username = await uniqueUsername(base);
    const email = row.email?.trim() || `${username}@sekolah.local`;
    const password = `${randomBytes(9).toString("hex")}Aa1!`;

    const userId = crypto.randomUUID();
    try {
      await execute(
        `INSERT INTO users (id, username, email, password_hash, full_name, role, status, must_change_password)
         VALUES (?, ?, ?, ?, ?, ?, 'active', 1)`,
        [userId, username, email, await hashPassword(password), row.full_name, config.role],
      );
      await execute(`UPDATE ${config.table} SET user_id = ? WHERE id = ?`, [userId, row.id]);
      credentials.push({ name: row.full_name, username, password });
    } catch {
      // Lewati baris yang gagal (misalnya email duplikat) agar proses tetap lanjut.
    }
  }

  await logAudit({
    userId: guard.user.id,
    action: "ACCOUNTS_GENERATE",
    module: "users",
    entityType: resource,
    detail: `${credentials.length} akun ${config.role} dibuat`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ created: credentials.length, credentials });
}
