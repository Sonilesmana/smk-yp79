import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const linkSchema = z.object({
  parent_id: z.string().trim().min(1).max(100),
  student_id: z.string().trim().min(1).max(100),
  relation: z.string().trim().min(2, "Hubungan minimal 2 karakter.").max(50),
});

const deleteSchema = z.object({
  parent_id: z.string().trim().min(1).max(100),
  student_id: z.string().trim().min(1).max(100),
});

async function guardView() {
  const primary = await apiGuard("parents.manage");
  if (!("status" in primary)) return primary;
  return apiGuard("users.manage");
}

export async function GET(request: Request) {
  const guard = await guardView();
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") || 100) || 100));
  const where = q
    ? "(p.full_name LIKE ? OR s.full_name LIKE ? OR s.nis LIKE ?)"
    : "1 = 1";
  const args: Value[] = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
  args.push(limit);

  const rows = await queryAll<Record<string, unknown>>(
    `SELECT ps.parent_id, ps.student_id, ps.relation, ps.verified_at,
            p.full_name AS parent_name, pu.email AS parent_email,
            s.full_name AS student_name, s.nis,
            c.name AS class_name, d.name AS department_name,
            vu.full_name AS verified_by_name
       FROM parent_student ps
       JOIN parents p ON p.id = ps.parent_id
       LEFT JOIN users pu ON pu.id = p.user_id
       JOIN students s ON s.id = ps.student_id AND s.deleted_at IS NULL
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN departments d ON d.id = s.department_id
       LEFT JOIN users vu ON vu.id = ps.verified_by
      WHERE ${where}
      ORDER BY ps.verified_at DESC, s.full_name
      LIMIT ?`,
    args,
  );

  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const guard = await apiGuard("users.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = linkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali data relasi orang tua." }, { status: 422 });
  }
  const { parent_id, student_id, relation } = parsed.data;

  const parent = await queryOne<{ id: string }>("SELECT id FROM parents WHERE id = ?", [parent_id]);
  if (!parent) {
    return NextResponse.json({ error: "Data orang tua tidak ditemukan." }, { status: 404 });
  }
  const student = await queryOne<{ id: string }>(
    "SELECT id FROM students WHERE id = ? AND deleted_at IS NULL",
    [student_id],
  );
  if (!student) {
    return NextResponse.json({ error: "Data siswa tidak ditemukan." }, { status: 404 });
  }
  const existing = await queryOne<{ parent_id: string }>(
    "SELECT parent_id FROM parent_student WHERE parent_id = ? AND student_id = ?",
    [parent_id, student_id],
  );
  if (existing) {
    return NextResponse.json({ error: "Relasi orang tua dan siswa ini sudah ada." }, { status: 409 });
  }

  // Admin yang membuat relasi dianggap sebagai verifikator, sehingga portal orang tua
  // langsung menampilkan anak yang sudah tertaut.
  await execute(
    `INSERT INTO parent_student (parent_id, student_id, relation, verified_by, verified_at)
     VALUES (?, ?, ?, ?, datetime('now'))`,
    [parent_id, student_id, relation, guard.user.id],
  );
  await logAudit({
    userId: guard.user.id,
    action: "PARENT_LINK_CREATE",
    module: "parent_links",
    entityType: "parent_student",
    entityId: `${parent_id}:${student_id}`,
    detail: `Relasi ${relation} antara orang tua ${parent_id} dan siswa ${student_id} dibuat dan diverifikasi.`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const guard = await apiGuard("users.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const parsed = deleteSchema.safeParse({
    parent_id: url.searchParams.get("parent_id"),
    student_id: url.searchParams.get("student_id"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "parent_id dan student_id wajib diisi sebagai query parameter." },
      { status: 422 },
    );
  }

  const { parent_id, student_id } = parsed.data;
  const result = await execute(
    "DELETE FROM parent_student WHERE parent_id = ? AND student_id = ?",
    [parent_id, student_id],
  );
  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "Relasi tidak ditemukan." }, { status: 404 });
  }

  await logAudit({
    userId: guard.user.id,
    action: "PARENT_LINK_DELETE",
    module: "parent_links",
    entityType: "parent_student",
    entityId: `${parent_id}:${student_id}`,
    detail: `Relasi orang tua ${parent_id} dengan siswa ${student_id} dihapus.`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ ok: true });
}
