import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

const STATUSES = [
  "draft",
  "submitted",
  "verifying",
  "needs_revision",
  "verified",
  "accepted",
  "rejected",
] as const;

export async function GET(request: Request) {
  const guard = await apiGuard("ppdb.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const rawStatus = (url.searchParams.get("status") || "").trim();
  const statusParsed = z.union([z.literal(""), z.enum(STATUSES)]).safeParse(rawStatus);
  const status = statusParsed.success ? statusParsed.data : "";

  const rawDepartment = (url.searchParams.get("department_id") || "").trim();
  const departmentId = z.string().uuid().safeParse(rawDepartment).success ? rawDepartment : "";
  const rawYear = (url.searchParams.get("academic_year_id") || "").trim();
  const academicYearId = z.string().uuid().safeParse(rawYear).success ? rawYear : "";

  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const perPage = Math.min(100, Math.max(5, Number(url.searchParams.get("perPage") || 20) || 20));

  const where = ["1 = 1"];
  const args: Value[] = [];
  if (q) {
    where.push(
      `(a.registration_no LIKE ? OR a.full_name LIKE ? OR a.nisn LIKE ?
         OR a.phone LIKE ? OR a.email LIKE ? OR a.parent_name LIKE ?)`,
    );
    args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (status) {
    where.push("a.status = ?");
    args.push(status);
  }
  if (departmentId) {
    where.push("a.department_id = ?");
    args.push(departmentId);
  }
  if (academicYearId) {
    where.push("a.academic_year_id = ?");
    args.push(academicYearId);
  }

  try {
    const [rows, count] = await Promise.all([
      queryAll(
        `SELECT a.*, d.name AS department_name, ay.name AS academic_year_name
           FROM ppdb_applications a
           LEFT JOIN departments d ON d.id = a.department_id
           LEFT JOIN academic_years ay ON ay.id = a.academic_year_id
          WHERE ${where.join(" AND ")}
          ORDER BY a.created_at DESC
          LIMIT ? OFFSET ?`,
        [...args, perPage, (page - 1) * perPage],
      ),
      queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM ppdb_applications a WHERE ${where.join(" AND ")}`,
        args,
      ),
    ]);
    return NextResponse.json({ rows, total: Number(count?.total ?? 0), page, perPage });
  } catch {
    return NextResponse.json({ error: "Data PPDB belum tersedia." }, { status: 500 });
  }
}
