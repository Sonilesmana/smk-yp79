import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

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

/** Pengumuman ditampilkan sebagai teks, sehingga semua tag HTML dibuang. */
function sanitizeContent(value: string): string {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}

function normalizeDate(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  return trimmed.replace("T", " ").slice(0, 19) || null;
}

export async function GET(request: Request) {
  const guard = await apiGuard("news.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const audience = (url.searchParams.get("audience") || "").trim().slice(0, 50);
  const rawPublished = (url.searchParams.get("is_published") || "all").trim();
  const published = z.enum(["all", "1", "0"]).safeParse(rawPublished);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const perPage = Math.min(100, Math.max(5, Number(url.searchParams.get("perPage") || 10) || 10));

  const where = ["1 = 1"];
  const args: Value[] = [];
  if (q) {
    where.push("(title LIKE ? OR content LIKE ? OR audience LIKE ?)");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (audience) {
    where.push("audience = ?");
    args.push(audience);
  }
  if (published.success && published.data !== "all") {
    where.push("is_published = ?");
    args.push(Number(published.data));
  }

  try {
    const [rows, count] = await Promise.all([
      queryAll(
        `SELECT * FROM announcements WHERE ${where.join(" AND ")}
          ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...args, perPage, (page - 1) * perPage],
      ),
      queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM announcements WHERE ${where.join(" AND ")}`,
        args,
      ),
    ]);
    return NextResponse.json({ rows, total: Number(count?.total ?? 0), page, perPage });
  } catch {
    return NextResponse.json({ error: "Pengumuman belum tersedia." }, { status: 500 });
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
  const startAt = normalizeDate(data.start_at);
  const endAt = normalizeDate(data.end_at);
  if (startAt && endAt && startAt > endAt) {
    return NextResponse.json(
      { error: "Waktu mulai harus sebelum waktu selesai.", details: { end_at: "Periksa kembali." } },
      { status: 422 },
    );
  }

  const id = crypto.randomUUID();
  await execute(
    `INSERT INTO announcements
      (id, title, content, audience, start_at, end_at, priority, is_published, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.title,
      content,
      data.audience?.trim() || "public",
      startAt,
      endAt,
      data.priority ?? "normal",
      data.is_published === false ? 0 : 1,
      guard.user.id,
    ],
  );
  await logAudit({
    userId: guard.user.id,
    action: "CMS_ANNOUNCEMENT_CREATE",
    module: "cms",
    entityType: "announcement",
    entityId: id,
    detail: `Pengumuman "${data.title}" ditambahkan`,
    ipAddress: clientIp(request.headers),
  });
  revalidatePublicContent();
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
