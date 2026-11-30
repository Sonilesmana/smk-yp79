import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { apiGuard } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const guard = await apiGuard("students.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { id } = await params;
  const student = await queryOne<{ qr_token: string; nis: string; full_name: string }>(
    "SELECT qr_token, nis, full_name FROM students WHERE id = ? AND deleted_at IS NULL",
    [id],
  );
  if (!student) return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });

  const payload = `SMKYP79-STUDENT:${student.qr_token}`;
  const png = await QRCode.toBuffer(payload, {
    type: "png",
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#123C70", light: "#FFFFFF" },
  });

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="qr-${student.nis}.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
