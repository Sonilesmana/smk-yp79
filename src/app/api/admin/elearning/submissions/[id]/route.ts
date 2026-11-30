import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const schema = z.object({
  score: z.number().min(0).max(1000),
  feedback: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["graded", "returned"]).default("graded"),
});

export async function PUT(request: Request, { params }: Context) {
  const guard = await apiGuard("elearning.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  if (guard.user.role === "siswa") {
    return NextResponse.json({ error: "Tidak memiliki hak akses." }, { status: 403 });
  }
  const { id } = await params;

  const submission = await queryOne<{
    id: string;
    max_score: number;
    assignment_title: string | null;
  }>(
    `SELECT sub.id, a.max_score, a.title AS assignment_title
       FROM assignment_submissions sub
       JOIN assignments a ON a.id = sub.assignment_id
      WHERE sub.id = ?`,
    [id],
  );
  if (!submission) {
    return NextResponse.json({ error: "Pengumpulan tugas tidak ditemukan." }, { status: 404 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali nilai dan masukan Anda." }, { status: 422 });
  }
  const data = parsed.data;
  if (data.score > Number(submission.max_score)) {
    return NextResponse.json(
      { error: `Nilai tidak boleh melebihi ${submission.max_score}.` },
      { status: 422 },
    );
  }

  try {
    await execute(
      `UPDATE assignment_submissions
          SET score = ?, feedback = ?, status = ?,
              graded_by = ?, graded_at = datetime('now')
        WHERE id = ?`,
      [data.score, data.feedback ?? null, data.status, guard.user.id, id],
    );
    await logAudit({
      userId: guard.user.id,
      action: "ASSIGNMENT_GRADE",
      module: "elearning",
      entityType: "assignment_submission",
      entityId: id,
      detail: `Pengumpulan tugas ${submission.assignment_title || id} dinilai ${data.score} (${data.status}).`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan penilaian." }, { status: 500 });
  }
}
