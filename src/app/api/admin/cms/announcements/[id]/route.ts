import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const PRIORITIES = ["normal", "important", "urgent"] as const;

const bodySchema = z.object({
  title: z.string().trim().min(1, "Judul pengumuman wajib diisi.").max(180),
  content: z.string().trim().min(1, "Isi pengumuman wajib diisi.").max(20000),
  audience: z.string().trim().max(50).optional(),
  start_at: z.string().trim().max(30).optional().nullable(),
  end_at: z.string().trim().max(30).optional().nullable(),
  priority: z.enum(PRIORITIES).optional(),
  is_published: z.boolean().optional(),
});

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

function sanitizeContent(value: string): string {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}

function normalizeDate(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  return trimmed.replace("T", " ").slice(0, 19) || null;
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("news.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const row = await queryOne("SELECT * FROM announcements WHERE id = ?", [id]);
  if (!row) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("news.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<Record<string, unknown>>("SELECT * FROM announcements WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data pengumuman.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const content = sanitizeContent(data.content);
  if (!content) {
    return NextResponse.json(
      { error: "Isi pengumuman tidak boleh kosong setelah dibersihkan." },
      { status: 422 },
    );
  }
  const startAt = normalizeDate(
    data.start_at !== undefined ? data.start_at : (text(existing.start_at) || null),
  );
  const endAt = normalizeDate(data.end_at !== undefined ? data.end_at : (text(existing.end_at) || null));
  if (startAt && endAt && startAt > endAt) {
    return NextResponse.json(
      { error: "Waktu mulai harus sebelum waktu selesai.", details: { end_at: "Periksa kembali." } },
      { status: 422 },
    );
  }

  const priorityParsed = z.enum(PRIORITIES).safeParse(data.priority ?? text(existing.priority));
  const priority = priorityParsed.success ? priorityParsed.data : "normal";
  const args: Value[] = [
    data.title,
    content,
    data.audience?.trim() || text(existing.audience) || "public",
    startAt,
    endAt,
    priority,
    data.is_published !== undefined ? (data.is_published ? 1 : 0) : (Number(existing.is_published) === 1 ? 1 : 0),
    id,
  ];

  await execute(
    `UPDATE announcements SET
       title = ?, content = ?, audience = ?, start_at = ?, end_at = ?, priority = ?, is_published = ?
     WHERE id = ?`,
    args,
  );
  await logAudit({
    userId: guard.user.id,
    action: "CMS_ANNOUNCEMENT_UPDATE",
    module: "cms",
    entityType: "announcement",
    entityId: id,
    detail: `Pengumuman "${data.title}" diperbarui`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("news.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<{ title: string }>("SELECT title FROM announcements WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });

  await execute("DELETE FROM announcements WHERE id = ?", [id]);
  await logAudit({
    userId: guard.user.id,
    action: "CMS_ANNOUNCEMENT_DELETE",
    module: "cms",
    entityType: "announcement",
    entityId: id,
    detail: `Pengumuman "${existing.title}" dihapus`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
