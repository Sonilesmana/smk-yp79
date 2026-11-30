import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { clientIp, logAudit, apiGuard } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

type Application = {
  id: string;
  status: string;
  nisn: string | null;
  full_name: string;
  gender: string | null;
  birth_place: string | null;
  birth_date: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  department_id: string | null;
  academic_year_id: string | null;
  verification_notes: string | null;
};

const bodySchema = z.object({
  nis: z.string().trim().min(1, "NIS wajib diisi.").max(30),
  class_id: z.string().uuid().optional().nullable(),
  department_id: z.string().uuid().optional().nullable(),
  academic_year_id: z.string().uuid().optional().nullable(),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

function validId(value: unknown): string | null {
  return typeof value === "string" && UUID_RE.test(value.trim()) ? value.trim() : null;
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("ppdb.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const application = await queryOne<Application>(
    `SELECT id, status, nisn, full_name, gender, birth_place, birth_date, address,
            phone, email, parent_name, parent_phone, department_id, academic_year_id,
            verification_notes
       FROM ppdb_applications WHERE id = ?`,
    [id],
  );
  if (!application) return NextResponse.json({ error: "Pendaftaran tidak ditemukan." }, { status: 404 });
  if (!["verified", "accepted"].includes(application.status)) {
    return NextResponse.json(
      { error: "Pendaftar harus berstatus terverifikasi sebelum diterima." },
      { status: 409 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali data penerimaan.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;

  const departmentId = data.department_id ?? validId(application.department_id);
  const academicYearId = data.academic_year_id ?? validId(application.academic_year_id);
  const classId = data.class_id ?? null;

  if (departmentId) {
    const found = await queryOne<{ id: string }>("SELECT id FROM departments WHERE id = ?", [departmentId]);
    if (!found) {
      return NextResponse.json(
        { error: "Program keahlian tidak ditemukan.", details: { department_id: "Pilihan tidak valid." } },
        { status: 422 },
      );
    }
  }
  if (academicYearId) {
    const found = await queryOne<{ id: string }>("SELECT id FROM academic_years WHERE id = ?", [academicYearId]);
    if (!found) {
      return NextResponse.json(
        { error: "Tahun ajaran tidak ditemukan.", details: { academic_year_id: "Pilihan tidak valid." } },
        { status: 422 },
      );
    }
  }
  if (classId) {
    const found = await queryOne<{ id: string }>("SELECT id FROM classes WHERE id = ?", [classId]);
    if (!found) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan.", details: { class_id: "Pilihan tidak valid." } },
        { status: 422 },
      );
    }
  }

  const duplicateNis = await queryOne<{ id: string }>("SELECT id FROM students WHERE nis = ?", [data.nis]);
  if (duplicateNis) {
    return NextResponse.json(
      { error: `NIS ${data.nis} sudah digunakan siswa lain.` },
      { status: 409 },
    );
  }

  const nisn = text(application.nisn).trim() || null;
  if (nisn) {
    const duplicateNisn = await queryOne<{ id: string }>("SELECT id FROM students WHERE nisn = ?", [nisn]);
    if (duplicateNisn) {
      return NextResponse.json(
        { error: `NISN ${nisn} sudah terdaftar sebagai siswa.` },
        { status: 409 },
      );
    }
  }

  const studentId = crypto.randomUUID();
  const gender = application.gender === "L" || application.gender === "P" ? application.gender : null;
  const studentArgs: Value[] = [
    studentId,
    data.nis,
    nisn,
    application.full_name,
    gender,
    text(application.birth_place).trim() || null,
    text(application.birth_date).trim() || null,
    text(application.address).trim() || null,
    text(application.phone).trim() || null,
    text(application.email).trim() || null,
    departmentId,
    classId,
    academicYearId,
    crypto.randomUUID(),
  ];

  try {
    await execute(
      `INSERT INTO students
        (id, nis, nisn, full_name, gender, birth_place, birth_date, address,
         phone, email, department_id, class_id, academic_year_id, status, qr_token)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      studentArgs,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("UNIQUE constraint failed")) {
      return NextResponse.json(
        { error: "NIS/NISN sudah digunakan siswa lain. Periksa data siswa." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Gagal membuat data siswa." }, { status: 500 });
  }

  // students tidak memiliki kolom parent_name; simpan keterangan orang tua di catatan verifikasi.
  const previousNotes = text(application.verification_notes).trim();
  const parentNote = `Nama orang tua: ${text(application.parent_name).trim() || "-"}${
    text(application.parent_phone).trim() ? ` · Telepon orang tua: ${text(application.parent_phone).trim()}` : ""
  }`;
  const notes = previousNotes.includes("Nama orang tua:")
    ? previousNotes
    : [previousNotes, parentNote].filter(Boolean).join("\n");

  await execute(
    `UPDATE ppdb_applications SET
       status = 'accepted', verification_notes = ?, verified_by = ?,
       verified_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ?`,
    [notes || null, guard.user.id, id],
  );

  await logAudit({
    userId: guard.user.id,
    action: "PPDB_ACCEPT",
    module: "ppdb",
    entityType: "ppdb_application",
    entityId: id,
    detail: `${application.full_name} diterima dengan NIS ${data.nis}`,
    ipAddress: clientIp(request.headers),
  });
  await logAudit({
    userId: guard.user.id,
    action: "STUDENTS_CREATE",
    module: "administration",
    entityType: "students",
    entityId: studentId,
    detail: `Siswa dibuat dari pendaftaran PPDB ${application.full_name}`,
    ipAddress: clientIp(request.headers),
  });

  revalidatePublicContent();
  return NextResponse.json({ ok: true, studentId, nis: data.nis }, { status: 201 });
}
