import { NextResponse } from "next/server";
import { destroySession, getCurrentUser, logAudit, clientIp } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user) {
    await logAudit({
      userId: user.id,
      action: "LOGOUT",
      module: "auth",
      entityType: "user",
      entityId: user.id,
      detail: "Logout",
      ipAddress: clientIp(request.headers),
    });
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
