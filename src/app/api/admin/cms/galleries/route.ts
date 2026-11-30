import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

const bodySchema = z.object({
  name: z.string().trim().min(1, "Nama galeri wajib diisi.").max(160),
  slug: z.string().trim().max(160).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  cover_url: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().optional(),
});

function makeSlug(input: string | null | undefined, name: string): string {
  return slugify(input?.trim() || name) || `galeri-${crypto.randomUUID().slice(0, 8)}`;
}

export async function GET(request: Request) {
  const guard = await apiGuard("gallery.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const perPage = Math.min(100, Math.max(5, Number(url.searchParams.get("perPage") || 20) || 20));

  const where = ["1 = 1"];
  const args: Value[] = [];
  if (q) {
    where.push("(name LIKE ? OR slug LIKE ? OR description LIKE ?)");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  try {
    const [rows, count] = await Promise.all([
      queryAll(
        `SELECT g.*, (SELECT COUNT(*) FROM gallery_images gi WHERE gi.gallery_id = g.id) AS image_count
           FROM galleries g WHERE ${where.join(" AND ")}
          ORDER BY g.created_at DESC LIMIT ? OFFSET ?`,
        [...args, perPage, (page - 1) * perPage],
      ),
      queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM galleries g WHERE ${where.join(" AND ")}`,
        args,
      ),
    ]);
    return NextResponse.json({ rows, total: Number(count?.total ?? 0), page, perPage });
  } catch {
    return NextResponse.json({ error: "Galeri belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("gallery.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data galeri.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const slug = makeSlug(data.slug, data.name);

  const duplicate = await queryOne<{ id: string }>("SELECT id FROM galleries WHERE slug = ?", [slug]);
  if (duplicate) {
    return NextResponse.json(
      { error: `Slug "${slug}" sudah digunakan. Pilih slug lain.` },
      { status: 409 },
    );
  }

  const id = crypto.randomUUID();
  try {
    await execute(
      `INSERT INTO galleries (id, slug, name, description, cover_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        data.name,
        data.description ?? null,
        data.cover_url ?? null,
        data.is_active === false ? 0 : 1,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "CMS_GALLERY_CREATE",
      module: "cms",
      entityType: "gallery",
      entityId: id,
      detail: `Galeri "${data.name}" ditambahkan`,
      ipAddress: clientIp(request.headers),
    });
    revalidatePublicContent();
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE constraint failed")) {
      return NextResponse.json(
        { error: `Slug "${slug}" sudah digunakan. Pilih slug lain.` },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Gagal menyimpan galeri." }, { status: 500 });
  }
}
