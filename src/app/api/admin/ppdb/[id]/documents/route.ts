import { NextResponse } from "next/server";
import { apiGuard } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("ppdb.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const application = await queryOne<{ id: string }>(
    "SELECT id FROM ppdb_applications WHERE id = ?",
    [id],
  );
  if (!application) return NextResponse.json({ error: "Pendaftaran tidak ditemukan." }, { status: 404 });

  try {
    // Formulir publik belum menyediakan unggah berkas, sehingga tabel ini bisa kosong.
    const rows = await queryAll(
      `SELECT id, application_id, document_type, file_url, status, notes, uploaded_at
         FROM ppdb_documents WHERE application_id = ?
        ORDER BY uploaded_at DESC`,
      [id],
    );
    return NextResponse.json({ rows });
  } catch {
    return NextResponse.json({ error: "Dokumen belum tersedia." }, { status: 500 });
  }
}
