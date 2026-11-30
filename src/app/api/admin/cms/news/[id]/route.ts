import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const STATUSES = ["draft", "published"] as const;

const bodySchema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi.").max(180),
  slug: z.string().trim().max(180).optional(),
  summary: z.string().trim().max(500).optional().default(""),
  content: z.string().max(100000).optional().default(""),
  thumbnail_url: z.string().trim().max(500).optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  seo_title: z.string().trim().max(180).optional().nullable(),
  seo_description: z.string().trim().max(300).optional().nullable(),
  status: z.enum(STATUSES).optional(),
  published_at: z.string().trim().max(30).optional().nullable(),
  is_placeholder: z.boolean().optional(),
});

const RICH_TAGS = [
  "p", "br", "strong", "em", "u", "h2", "h3", "ul", "ol", "li",
  "a", "blockquote", "img", "figure", "figcaption",
];

function sanitizeContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: RICH_TAGS,
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
    allowedSchemes: ["http", "https"],
  });
}

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

function normalizePublishedAt(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  return trimmed.replace("T", " ").slice(0, 19) || null;
}

function nowTimestamp(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("news.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const row = await queryOne(
    `SELECT n.*, c.name AS category_name
       FROM news n LEFT JOIN news_categories c ON c.id = n.category_id
      WHERE n.id = ?`,
    [id],
  );
  if (!row) return NextResponse.json({ error: "Berita tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ row });
}

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("news.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<Record<string, unknown>>(
    `SELECT id, slug, title, summary, content, thumbnail_url, category_id, seo_title,
            seo_description, status, published_at, is_placeholder
       FROM news WHERE id = ?`,
    [id],
  );
  if (!existing) return NextResponse.json({ error: "Berita tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data berita.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const slug =
    slugify(data.slug?.trim() || data.title) ||
    `berita-${crypto.randomUUID().slice(0, 8)}`;

  const duplicate = await queryOne<{ id: string }>(
    "SELECT id FROM news WHERE slug = ? AND id <> ?",
    [slug, id],
  );
  if (duplicate) {
    return NextResponse.json(
      { error: `Slug "${slug}" sudah digunakan. Pilih slug lain.` },
      { status: 409 },
    );
  }

  const categoryId =
    data.category_id !== undefined ? data.category_id : (text(existing.category_id) || null);
  if (categoryId) {
    const category = await queryOne<{ id: string }>(
      "SELECT id FROM news_categories WHERE id = ?",
      [categoryId],
    );
    if (!category) {
      return NextResponse.json(
        { error: "Kategori berita tidak ditemukan.", details: { category_id: "Pilihan tidak valid." } },
        { status: 422 },
      );
    }
  }

  const statusParsed = z.enum(STATUSES).safeParse(data.status ?? text(existing.status));
  const status = statusParsed.success ? statusParsed.data : "draft";
  const publishedSource =
    data.published_at !== undefined ? data.published_at : (text(existing.published_at) || null);
  const publishedAt =
    normalizePublishedAt(publishedSource) ?? (status === "published" ? nowTimestamp() : null);
  const placeholder =
    data.is_placeholder !== undefined
      ? data.is_placeholder
      : Number(existing.is_placeholder) === 1;

  const args: Value[] = [
    slug,
    data.title,
    data.summary,
    sanitizeContent(data.content !== undefined ? data.content : text(existing.content)),
    data.thumbnail_url !== undefined ? data.thumbnail_url : (text(existing.thumbnail_url) || null),
    categoryId,
    data.seo_title !== undefined ? data.seo_title : (text(existing.seo_title) || null),
    data.seo_description !== undefined
      ? data.seo_description
      : (text(existing.seo_description) || null),
    status,
    publishedAt,
    placeholder ? 1 : 0,
    id,
  ];

  try {
    await execute(
      `UPDATE news SET
         slug = ?, title = ?, summary = ?, content = ?, thumbnail_url = ?, category_id = ?,
         seo_title = ?, seo_description = ?, status = ?, published_at = ?, is_placeholder = ?,
         updated_at = datetime('now')
       WHERE id = ?`,
      args,
    );
    await logAudit({
      userId: guard.user.id,
      action: "CMS_NEWS_UPDATE",
      module: "cms",
      entityType: "news",
      entityId: id,
      detail: `Berita "${data.title}" diperbarui`,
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
    return NextResponse.json({ error: "Gagal memperbarui berita." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("news.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<{ title: string }>("SELECT title FROM news WHERE id = ?", [id]);
  if (!existing) return NextResponse.json({ error: "Berita tidak ditemukan." }, { status: 404 });

  await execute("DELETE FROM news WHERE id = ?", [id]);
  await logAudit({
    userId: guard.user.id,
    action: "CMS_NEWS_DELETE",
    module: "cms",
    entityType: "news",
    entityId: id,
    detail: `Berita "${existing.title}" dihapus`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
