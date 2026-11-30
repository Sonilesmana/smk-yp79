import { NextResponse } from "next/server";
import type { Value } from "@libsql/client";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const STATUSES = [
  "draft",
  "submitted",
  "verifying",
  "needs_revision",
  "verified",
  "accepted",
  "rejected",
] as const;

const VERIFIED_STATUSES = new Set<string>(["verified", "accepted", "rejected"]);

const bodySchema = z.object({
  status: z.enum(STATUSES),
  verification_notes: z.string().trim().max(1000).optional().nullable(),
});

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const guard = await apiGuard("ppdb.manage");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const existing = await queryOne<{ status: string; full_name: string }>(
    "SELECT status, full_name FROM ppdb_applications WHERE id = ?",
    [id],
  );
  if (!existing) return NextResponse.json({ error: "Pendaftaran tidak ditemukan." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa kembali status pendaftaran.", details: parsed.error.flatten().fieldErrors },
      { status: 422 },
    );
  }
  const data = parsed.data;

  const assignments = ["status = ?", "updated_at = datetime('now')"];
  const args: Value[] = [data.status];
  if (data.verification_notes !== undefined) {
    assignments.push("verification_notes = ?");
    args.push(data.verification_notes);
  }
  if (VERIFIED_STATUSES.has(data.status)) {
    assignments.push("verified_by = ?", "verified_at = datetime('now')");
    args.push(guard.user.id);
  }
  args.push(id);

  await execute(
    `UPDATE ppdb_applications SET ${assignments.join(", ")} WHERE id = ?`,
    args,
  );
  await logAudit({
    userId: guard.user.id,
    action: "PPDB_STATUS_UPDATE",
    module: "ppdb",
    entityType: "ppdb_application",
    entityId: id,
    detail: `${existing.full_name}: ${existing.status} → ${data.status}`,
    ipAddress: clientIp(request.headers),
  });
  return NextResponse.json({ ok: true, status: data.status });
}
