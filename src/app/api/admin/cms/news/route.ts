import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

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

function makeSlug(input: string | null | undefined, title: string): string {
  return (
    slugify(input?.trim() || title) || `berita-${crypto.randomUUID().slice(0, 8)}`
  );
}

function normalizePublishedAt(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  return text.replace("T", " ").slice(0, 19) || null;
}

function nowTimestamp(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

export async function GET(request: Request) {
  const guard = await apiGuard("news.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const rawStatus = (url.searchParams.get("status") || "all").trim();
  const statusParsed = z.union([z.literal("all"), z.enum(STATUSES)]).safeParse(rawStatus);
  const status = statusParsed.success ? statusParsed.data : "all";
  const rawCategory = (url.searchParams.get("category_id") || "").trim();
  const categoryId = z.string().uuid().safeParse(rawCategory).success ? rawCategory : "";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const perPage = Math.min(100, Math.max(5, Number(url.searchParams.get("perPage") || 10) || 10));

  const where = ["1 = 1"];
  const args: Value[] = [];
  if (q) {
    where.push("(n.title LIKE ? OR n.slug LIKE ? OR n.summary LIKE ?)");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (status !== "all") {
    where.push("n.status = ?");
    args.push(status);
  }
  if (categoryId) {
    where.push("n.category_id = ?");
    args.push(categoryId);
  }

  try {
    const [rows, count] = await Promise.all([
      queryAll(
        `SELECT n.*, c.name AS category_name
           FROM news n LEFT JOIN news_categories c ON c.id = n.category_id
          WHERE ${where.join(" AND ")}
          ORDER BY n.published_at DESC, n.created_at DESC
          LIMIT ? OFFSET ?`,
        [...args, perPage, (page - 1) * perPage],
      ),
      queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM news n WHERE ${where.join(" AND ")}`,
        args,
      ),
    ]);
    return NextResponse.json({
      rows,
      total: Number(count?.total ?? 0),
      page,
      perPage,
    });
  } catch {
    return NextResponse.json({ error: "Berita belum tersedia." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await apiGuard("news.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data berita.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const slug = makeSlug(data.slug, data.title);

  const duplicate = await queryOne<{ id: string }>("SELECT id FROM news WHERE slug = ?", [slug]);
  if (duplicate) {
    return NextResponse.json(
      { error: `Slug "${slug}" sudah digunakan. Pilih slug lain.` },
      { status: 409 },
    );
  }

  if (data.category_id) {
    const category = await queryOne<{ id: string }>(
      "SELECT id FROM news_categories WHERE id = ?",
      [data.category_id],
    );
    if (!category) {
      return NextResponse.json(
        { error: "Kategori berita tidak ditemukan.", details: { category_id: "Pilihan tidak valid." } },
        { status: 422 },
      );
    }
  }

  const status = data.status ?? "draft";
  const publishedAt =
    normalizePublishedAt(data.published_at) ?? (status === "published" ? nowTimestamp() : null);
  const id = crypto.randomUUID();

  try {
    await execute(
      `INSERT INTO news
        (id, slug, title, summary, content, thumbnail_url, category_id, seo_title,
         seo_description, status, published_at, author_id, is_placeholder)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        data.title,
        data.summary,
        sanitizeContent(data.content),
        data.thumbnail_url ?? null,
        data.category_id ?? null,
        data.seo_title ?? null,
        data.seo_description ?? null,
        status,
        publishedAt,
        guard.user.id,
        data.is_placeholder === false ? 0 : 1,
      ],
    );
    await logAudit({
      userId: guard.user.id,
      action: "CMS_NEWS_CREATE",
      module: "cms",
      entityType: "news",
      entityId: id,
      detail: `Berita "${data.title}" ditambahkan`,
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
    return NextResponse.json({ error: "Gagal menyimpan berita." }, { status: 500 });
  }
}
