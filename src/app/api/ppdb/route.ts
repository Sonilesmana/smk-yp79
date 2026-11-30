import { NextResponse } from "next/server";
import { z } from "zod";
import { execute, queryOne } from "@/lib/db";
import { clientIp } from "@/lib/auth";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

const schema = z.object({
  full_name: z.string().trim().min(3).max(120),
  nik: z.string().trim().regex(/^[0-9]{0,16}$/).optional().default(""),
  nisn: z.string().trim().regex(/^[0-9]{0,10}$/).optional().default(""),
  gender: z.enum(["L", "P"]),
  birth_place: z.string().trim().min(2).max(80),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  address: z.string().trim().min(5).max(500),
  previous_school: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^[0-9+()\s-]{8,20}$/),
  email: z.union([z.email(), z.literal("")]).optional().default(""),
  parent_name: z.string().trim().min(2).max(120),
  parent_phone: z.string().trim().regex(/^[0-9+()\s-]{8,20}$/),
  department_id: z.string().uuid(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data pendaftaran Anda.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }

  const data = parsed.data;
  const department = await queryOne<{ id: string }>(
    "SELECT id FROM departments WHERE id = ? AND is_active = 1",
    [data.department_id],
  );
  if (!department) {
    return NextResponse.json({ error: "Program keahlian tidak valid." }, { status: 422 });
  }

  const recent = await queryOne<{ total: number }>(
    `SELECT COUNT(*) AS total FROM ppdb_applications
      WHERE phone = ? AND created_at > datetime('now', '-10 minutes')`,
    [data.phone],
  );
  if (Number(recent?.total ?? 0) >= 3) {
    return NextResponse.json(
      { error: "Terlalu banyak pendaftaran dalam waktu singkat. Coba lagi beberapa menit." },
      { status: 429 },
    );
  }

  const year = new Date().getFullYear();
  const registrationNo = `PPDB-${year}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const activeYear = await queryOne<{ id: string }>(
    "SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1",
  );

  await execute(
    `INSERT INTO ppdb_applications
      (id, registration_no, full_name, nik, nisn, gender, birth_place, birth_date, address,
       previous_school, phone, email, parent_name, parent_phone, department_id, academic_year_id,
       status, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', datetime('now'))`,
    [
      crypto.randomUUID(),
      registrationNo,
      data.full_name,
      data.nik,
      data.nisn,
      data.gender,
      data.birth_place,
      data.birth_date,
      data.address,
      data.previous_school,
      data.phone,
      data.email,
      data.parent_name,
      data.parent_phone,
      data.department_id,
      activeYear?.id ?? null,
    ],
  );

  await execute(
    `INSERT INTO audit_logs (id, action, module, entity_type, entity_id, detail, ip_address)
     VALUES (?, 'PPDB_SUBMIT', 'ppdb', 'ppdb_application', ?, ?, ?)`,
    [crypto.randomUUID(), registrationNo, "Pendaftaran baru dari formulir publik", clientIp(request.headers)],
  );

  revalidatePublicContent();
  return NextResponse.json({ registrationNo }, { status: 201 });
}
