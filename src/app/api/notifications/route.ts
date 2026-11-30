import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { getCurrentUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });

  const url = new URL(request.url);
  const rawFilter = (url.searchParams.get("is_read") || "").trim().toLowerCase();
  let isRead: number | null = null;
  if (rawFilter === "true" || rawFilter === "1") isRead = 1;
  if (rawFilter === "false" || rawFilter === "0") isRead = 0;

  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 50) || 50));
  const where = ["user_id = ?"];
  const args: Value[] = [user.id];
  if (isRead !== null) {
    where.push("is_read = ?");
    args.push(isRead);
  }
  args.push(limit);

  const notifications = await queryAll<Record<string, unknown>>(
    `SELECT id, title, body, category, link, is_read, created_at
       FROM notifications
      WHERE ${where.join(" AND ")}
      ORDER BY created_at DESC
      LIMIT ?`,
    args,
  );

  return NextResponse.json({ notifications });
}
