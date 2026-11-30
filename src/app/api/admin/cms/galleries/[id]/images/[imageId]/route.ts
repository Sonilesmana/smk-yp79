import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; imageId: string }> };

const bodySchema = z.object({
  image_url: z.string().trim().min(1, "URL gambar wajib diisi.").max(500),
  caption: z.string().trim().max(300).optional().nullable(),
  sort_order: z.coerce.number().int().min(-1000).max(10000).optional().default(0),
});

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

export async function GET(_request: Request, { params }: Context) {
  const { id, imageId } = await params;
  const guard = await apiGuard("gallery.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const row = await queryOne(
    "SELECT * FROM gallery_images WHERE id = ? AND gallery_id = ?",
    [imageId, id],
  );
  if (!row) return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const { id, imageId } = await params;
  const guard = await apiGuard("gallery.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<Record<string, unknown>>(
    "SELECT * FROM gallery_images WHERE id = ? AND gallery_id = ?",
    [imageId, id],
  );
  if (!existing) return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data foto.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const args: Value[] = [
    data.image_url,
    data.caption !== undefined ? data.caption : (text(existing.caption) || null),
    data.sort_order,
    imageId,
    id,
  ];

  await execute(
    `UPDATE gallery_images SET image_url = ?, caption = ?, sort_order = ?
      WHERE id = ? AND gallery_id = ?`,
    args,
  );
  await logAudit({
    userId: guard.user.id,
    action: "CMS_GALLERY_IMAGE_UPDATE",
    module: "cms",
    entityType: "gallery_image",
    entityId: imageId,
    detail: "Foto galeri diperbarui",
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Context) {
  const { id, imageId } = await params;
  const guard = await apiGuard("gallery.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM gallery_images WHERE id = ? AND gallery_id = ?",
    [imageId, id],
  );
  if (!existing) return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });

  await execute("DELETE FROM gallery_images WHERE id = ? AND gallery_id = ?", [imageId, id]);
  await logAudit({
    userId: guard.user.id,
    action: "CMS_GALLERY_IMAGE_DELETE",
    module: "cms",
    entityType: "gallery_image",
    entityId: imageId,
    detail: "Foto galeri dihapus",
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
