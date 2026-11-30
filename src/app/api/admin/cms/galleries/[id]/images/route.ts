import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  image_url: z.string().trim().min(1, "URL gambar wajib diisi.").max(500),
  caption: z.string().trim().max(300).optional().nullable(),
  sort_order: z.coerce.number().int().min(-1000).max(10000).optional().default(0),
});

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("gallery.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const gallery = await queryOne<{ id: string }>("SELECT id FROM galleries WHERE id = ?", [id]);
  if (!gallery) return NextResponse.json({ error: "Galeri tidak ditemukan." }, { status: 404 });

  const rows = await queryAll(
    "SELECT * FROM gallery_images WHERE gallery_id = ? ORDER BY sort_order ASC, id ASC",
    [id],
  );
  return NextResponse.json({ rows });
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("gallery.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const gallery = await queryOne<{ name: string }>("SELECT name FROM galleries WHERE id = ?", [id]);
  if (!gallery) return NextResponse.json({ error: "Galeri tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data foto.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const imageId = crypto.randomUUID();
  const args: Value[] = [imageId, id, data.image_url, data.caption ?? null, data.sort_order];

  await execute(
    `INSERT INTO gallery_images (id, gallery_id, image_url, caption, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
    args,
  );
  await logAudit({
    userId: guard.user.id,
    action: "CMS_GALLERY_IMAGE_CREATE",
    module: "cms",
    entityType: "gallery_image",
    entityId: imageId,
    detail: `Foto ditambahkan ke galeri "${gallery.name}"`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true, id: imageId }, { status: 201 });
}
