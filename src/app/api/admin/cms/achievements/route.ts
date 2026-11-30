import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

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

export async function GET(request: Request) {
  const guard = await apiGuard("achievements.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const category = (url.searchParams.get("category") || "").trim().slice(0, 80);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const perPage = Math.min(100, Math.max(5, Number(url.searchParams.get("perPage") || 10) || 10));

  const where = ["1 = 1"];
  const args: Value[] = [];
  if (q) {
    where.push(
      "(title LIKE ? OR achieved_by LIKE ? OR event_name LIKE ? OR category LIKE ? OR level LIKE ?)",
    );
    args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (category) {
    where.push("category = ?");
    args.push(category);
  }

  try {
    const [rows, count] = await Promise.all([
      queryAll(
        `SELECT * FROM achievements WHERE ${where.join(" AND ")}
          ORDER BY achieved_at DESC, created_at DESC LIMIT ? OFFSET ?`,
        [...args, perPage, (page - 1) * perPage],
      ),
      queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM achievements WHERE ${where.join(" AND ")}`,
        args,
      ),
    ]);
    return NextResponse.json({ rows, total: Number(count?.total ?? 0), page, perPage });
  } catch {
    return NextResponse.json({ error: "Prestasi belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("achievements.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data prestasi.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const id = crypto.randomUUID();

  await execute(
    `INSERT INTO achievements
      (id, title, category, achieved_by, event_name, level, achieved_at,
       description, image_url, is_placeholder)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.title,
      data.category?.trim() || "Siswa",
      data.achieved_by?.trim() || "",
      data.event_name ?? null,
      data.level ?? null,
      data.achieved_at ?? null,
      data.description ?? null,
      data.image_url ?? null,
      data.is_placeholder === false ? 0 : 1,
    ],
  );
  await logAudit({
    userId: guard.user.id,
    action: "CMS_ACHIEVEMENT_CREATE",
    module: "cms",
    entityType: "achievement",
    entityId: id,
    detail: `Prestasi "${data.title}" ditambahkan`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
