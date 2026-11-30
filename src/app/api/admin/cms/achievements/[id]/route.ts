import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  title: z.string().trim().min(1, "Judul prestasi wajib diisi.").max(180),
  category: z.string().trim().max(80).optional(),
  achieved_by: z.string().trim().max(180).optional(),
  event_name: z.string().trim().max(180).optional().nullable(),
  level: z.string().trim().max(80).optional().nullable(),
  achieved_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
    .optional()
    .nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
  is_placeholder: z.boolean().optional(),
});

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("achievements.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const row = await queryOne("SELECT * FROM achievements WHERE id = ?", [id]);
  if (!row) return NextResponse.json({ error: "Prestasi tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("achievements.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<Record<string, unknown>>(
    "SELECT * FROM achievements WHERE id = ?",
    [id],
  );
  if (!existing) return NextResponse.json({ error: "Prestasi tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data prestasi.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const resolve = (key: keyof typeof data): string | null => {
    const value = data[key];
    return value !== undefined ? (typeof value === "string" ? value : null) : (text(existing[key]) || null);
  };
  const placeholder =
    data.is_placeholder !== undefined
      ? data.is_placeholder
      : Number(existing.is_placeholder) === 1;

  const args: Value[] = [
    data.title,
    data.category?.trim() || text(existing.category) || "Siswa",
    data.achieved_by?.trim() || text(existing.achieved_by),
    resolve("event_name"),
    resolve("level"),
    resolve("achieved_at"),
    resolve("description"),
    resolve("image_url"),
    placeholder ? 1 : 0,
    id,
  ];

  await execute(
    `UPDATE achievements SET
       title = ?, category = ?, achieved_by = ?, event_name = ?, level = ?, achieved_at = ?,
       description = ?, image_url = ?, is_placeholder = ?
     WHERE id = ?`,
    args,
  );
  await logAudit({
    userId: guard.user.id,
    action: "CMS_ACHIEVEMENT_UPDATE",
    module: "cms",
    entityType: "achievement",
    entityId: id,
    detail: `Prestasi "${data.title}" diperbarui`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("achievements.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<{ title: string }>("SELECT title FROM achievements WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Prestasi tidak ditemukan." }, { status: 404 });

  await execute("DELETE FROM achievements WHERE id = ?", [id]);
  await logAudit({
    userId: guard.user.id,
    action: "CMS_ACHIEVEMENT_DELETE",
    module: "cms",
    entityType: "achievement",
    entityId: id,
    detail: `Prestasi "${existing.title}" dihapus`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
