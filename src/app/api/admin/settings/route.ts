import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, getCurrentUser, logAudit } from "@/lib/auth";
import { execute } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";
import { revalidatePublicContent } from "@/lib/revalidate";

export const runtime = "nodejs";

const allowedKeys = [
  "school_name", "tagline", "short_description", "history", "vision", "mission", "goals",
  "address", "phone", "email", "social_facebook", "social_instagram", "social_youtube",
  "hero_image_url", "ppdb_year", "ppdb_schedule", "ppdb_requirements", "ppdb_flow",
];

const schema = z.object({
  settings: z.record(z.string(), z.string().max(5000)).refine(
    (record) => Object.keys(record).every((key) => allowedKeys.includes(key)),
    { message: "Ada kunci pengaturan yang tidak dikenal." },
  ),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!hasAnyPermission(user.roles, "settings.manage")) {
    return NextResponse.json({ error: "Tidak memiliki hak akses." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Data pengaturan tidak valid." }, { status: 422 });
  }

  for (const [key, value] of Object.entries(parsed.data.settings)) {
    await execute(
      `UPDATE school_settings
          SET value = ?, is_placeholder = 0, updated_by = ?, updated_at = datetime('now')
        WHERE key = ?`,
      [value, user.id, key],
    );
  }
  await logAudit({
    userId: user.id,
    action: "SETTINGS_UPDATE",
    module: "settings",
    detail: `${Object.keys(parsed.data.settings).length} pengaturan diperbarui`,
    ipAddress: clientIp(request.headers),
  });

  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
