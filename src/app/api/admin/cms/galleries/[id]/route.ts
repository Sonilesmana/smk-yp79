import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  name: z.string().trim().min(1, "Nama galeri wajib diisi.").max(160),
  slug: z.string().trim().max(160).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  cover_url: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().optional(),
});

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("gallery.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const row = await queryOne("SELECT * FROM galleries WHERE id = ?", [id]);
  if (!row) return NextResponse.json({ error: "Galeri tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("gallery.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<Record<string, unknown>>("SELECT * FROM galleries WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Galeri tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data galeri.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const slug =
    slugify(data.slug?.trim() || data.name) || `galeri-${crypto.randomUUID().slice(0, 8)}`;

  const duplicate = await queryOne<{ id: string }>(
    "SELECT id FROM galleries WHERE slug = ? AND id <> ?",
    [slug, id],
  );
  if (duplicate) {
    return NextResponse.json(
      { error: `Slug "${slug}" sudah digunakan. Pilih slug lain.` },
      { status: 409 },
    );
  }

  const args: Value[] = [
    slug,
    data.name,
    data.description !== undefined ? data.description : (text(existing.description) || null),
    data.cover_url !== undefined ? data.cover_url : (text(existing.cover_url) || null),
    data.is_active !== undefined ? (data.is_active ? 1 : 0) : (Number(existing.is_active) === 1 ? 1 : 0),
    id,
  ];

  try {
    await execute(
      `UPDATE galleries SET slug = ?, name = ?, description = ?, cover_url = ?, is_active = ?
       WHERE id = ?`,
      args,
    );
    await logAudit({
      userId: guard.user.id,
      action: "CMS_GALLERY_UPDATE",
      module: "cms",
      entityType: "gallery",
      entityId: id,
      detail: `Galeri "${data.name}" diperbarui`,
      ipAddress: clientIp(request.headers),
    });
    revalidatePublicContent();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE constraint failed")) {
      return NextResponse.json(
        { error: `Slug "${slug}" sudah digunakan. Pilih slug lain.` },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Gagal memperbarui galeri." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("gallery.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<{ name: string }>("SELECT name FROM galleries WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Galeri tidak ditemukan." }, { status: 404 });

  // gallery_images memiliki ON DELETE CASCADE.
  await execute("DELETE FROM galleries WHERE id = ?", [id]);
  await logAudit({
    userId: guard.user.id,
    action: "CMS_GALLERY_DELETE",
    module: "cms",
    entityType: "gallery",
    entityId: id,
    detail: `Galeri "${existing.name}" dihapus beserta fotonya`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
