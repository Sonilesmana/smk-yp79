import { NextResponse } from "next/server";
import { apiGuard } from "@/lib/auth";
import { queryAll } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const guard = await apiGuard("coordination.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const users = await queryAll<{ id: string; full_name: string; role: string }>(
    `SELECT id, full_name, role FROM users
      WHERE status = 'active' AND deleted_at IS NULL
      ORDER BY full_name LIMIT 200`,
  );
  return NextResponse.json({ users });
}
