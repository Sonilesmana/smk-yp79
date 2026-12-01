import { NextResponse } from "next/server";
import { clientIp, logAudit, requireAnyRole } from "@/lib/auth";
import { runSystemMigration } from "@/lib/migrations";

export const runtime = "nodejs";

/** Migrasi idempoten hanya untuk super admin; tidak menerima input SQL dari klien. */
export async function POST(request: Request) {
  const user = await requireAnyRole(["super_admin"]);
  try {
    const result = await runSystemMigration();
    await logAudit({
      userId: user.id,
      action: "SYSTEM_MIGRATION",
      module: "settings",
      entityType: "system",
      detail: `roles=${result.roles} permissions=${result.permissions}`,
      ipAddress: clientIp(request.headers),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Migrasi gagal." },
      { status: 500 },
    );
  }
}
