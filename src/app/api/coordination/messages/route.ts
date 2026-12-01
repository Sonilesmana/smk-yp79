import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const runtime = "nodejs";

const schema = z.object({
  task_id: z.string().uuid(),
  recipient_id: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

export async function POST(request: Request) {
  const guard = await apiGuard("coordination.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Pesan tidak valid." }, { status: 422 });
  }
  const data = parsed.data;

  const task = await queryOne<{ sender_id: string; recipient_id: string }>(
    "SELECT sender_id, recipient_id FROM workflow_tasks WHERE id = ?",
    [data.task_id],
  );
  const allowed =
    hasAnyPermission(guard.user.roles, "coordination.manage") ||
    (task && (task.sender_id === guard.user.id || task.recipient_id === guard.user.id));
  if (!allowed) {
    return NextResponse.json({ error: "Tugas tidak dapat diakses." }, { status: 404 });
  }

  await execute(
    `INSERT INTO coordination_messages (id, task_id, sender_id, recipient_id, body)
     VALUES (?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), data.task_id, guard.user.id, data.recipient_id, data.body],
  );
  await execute(
    `INSERT INTO notifications (id, user_id, title, body, category, link, is_read)
     VALUES (?, ?, ?, ?, 'koordinasi', ?, 0)`,
    [
      crypto.randomUUID(),
      data.recipient_id,
      "Pesan koordinasi baru",
      data.body.slice(0, 160),
      "/dashboard/koordinasi",
    ],
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}
