import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (user.role !== "orang_tua") {
    return NextResponse.json({ error: "Hanya akun orang tua yang dapat mengakses data ini." }, { status: 403 });
  }

  const parent = await queryOne<{ id: string }>("SELECT id FROM parents WHERE user_id = ?", [user.id]);
  if (!parent) return NextResponse.json([]);

  const children = await queryAll<Record<string, unknown>>(
    `SELECT s.id, s.nis, s.full_name, s.status, s.photo_url,
            c.name AS class_name, d.name AS department_name,
            ps.relation, ps.verified_at
       FROM parent_student ps
       JOIN students s ON s.id = ps.student_id AND s.deleted_at IS NULL
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN departments d ON d.id = s.department_id
      WHERE ps.parent_id = ? AND ps.verified_at IS NOT NULL
      ORDER BY s.full_name`,
    [parent.id],
  );

  return NextResponse.json(children);
}
