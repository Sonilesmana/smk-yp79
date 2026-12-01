import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll, queryOne } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const statusSchema = z.object({
  status: z.enum([
    "submitted",
    "reviewing",
    "needs_revision",
    "approved",
    "rejected",
    "in_progress",
    "completed",
    "archived",
  ]),
  note: z.string().trim().max(1000).optional().default(""),
});

async function canAccess(userId: string, roles: string[], taskId: string): Promise<boolean> {
  if (hasAnyPermission(roles, "coordination.manage")) return true;
  const task = await queryOne<{ sender_id: string; recipient_id: string }>(
    "SELECT sender_id, recipient_id FROM workflow_tasks WHERE id = ?",
    [taskId],
  );
  return Boolean(task && (task.sender_id === userId || task.recipient_id === userId));
}

export async function GET(_request: Request, context: Context) {
  const guard = await apiGuard("coordination.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await context.params;
  if (!(await canAccess(guard.user.id, guard.user.roles, id))) {
    return NextResponse.json({ error: "Tugas tidak ditemukan atau tidak dapat diakses." }, { status: 404 });
  }

  const [task, history, messages, approvals] = await Promise.all([
    queryOne<Record<string, unknown>>(
      `SELECT t.*, s.full_name AS sender_name, r.full_name AS recipient_name
         FROM workflow_tasks t
         LEFT JOIN users s ON s.id = t.sender_id
         LEFT JOIN users r ON r.id = t.recipient_id
        WHERE t.id = ?`,
      [id],
    ),
    queryAll<Record<string, unknown>>(
      `SELECT h.*, u.full_name AS actor_name
         FROM workflow_history h LEFT JOIN users u ON u.id = h.actor_id
        WHERE h.task_id = ? ORDER BY h.created_at`,
      [id],
    ),
    queryAll<Record<string, unknown>>(
      `SELECT m.*, u.full_name AS sender_name
         FROM coordination_messages m LEFT JOIN users u ON u.id = m.sender_id
        WHERE m.task_id = ? ORDER BY m.created_at`,
      [id],
    ),
    queryAll<Record<string, unknown>>(
      `SELECT a.*, u.full_name AS approver_name
         FROM workflow_approvals a LEFT JOIN users u ON u.id = a.approver_id
        WHERE a.task_id = ? ORDER BY a.created_at`,
      [id],
    ),
  ]);

  return NextResponse.json({ task, history, messages, approvals });
}

export async function PATCH(request: Request, context: Context) {
  const guard = await apiGuard("coordination.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { id } = await context.params;
  if (!(await canAccess(guard.user.id, guard.user.roles, id))) {
    return NextResponse.json({ error: "Tugas tidak ditemukan atau tidak dapat diakses." }, { status: 404 });
  }
  const parsed = statusSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Status tidak valid." }, { status: 422 });
  }
  const { status, note } = parsed.data;

  if ((status === "approved" || status === "rejected") && !hasAnyPermission(guard.user.roles, "workflow.approve")) {
    return NextResponse.json({ error: "Hanya pejabat yang berwenang yang dapat menyetujui/menolak." }, { status: 403 });
  }

  const existing = await queryOne<{
    reference_no: string;
    status: string;
    sender_id: string;
    recipient_id: string;
    title: string;
  }>("SELECT reference_no, status, sender_id, recipient_id, title FROM workflow_tasks WHERE id = ?", [id]);
  if (!existing) {
    return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
  }

  await execute(
    "UPDATE workflow_tasks SET status = ?, updated_at = datetime('now') WHERE id = ?",
    [status, id],
  );
  await execute(
    `INSERT INTO workflow_history (id, task_id, actor_id, from_status, to_status, note)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), id, guard.user.id, existing.status, status, note || null],
  );

  if (status === "approved" || status === "rejected") {
    await execute(
      `INSERT INTO workflow_approvals (id, task_id, approver_id, status, note, decided_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      [crypto.randomUUID(), id, guard.user.id, status, note || null],
    );
  }

  const notifyIds = [...new Set([existing.sender_id, existing.recipient_id])];
  for (const userId of notifyIds) {
    await execute(
      `INSERT INTO notifications (id, user_id, title, body, category, link, is_read)
       VALUES (?, ?, ?, ?, 'koordinasi', ?, 0)`,
      [
        crypto.randomUUID(),
        userId,
        `Status tugas ${existing.reference_no}: ${status}`,
        `${existing.title}${note ? ` — ${note}` : ""}`,
        "/dashboard/koordinasi",
      ],
    );
  }
  await logAudit({
    userId: guard.user.id,
    action: "WORKFLOW_STATUS_UPDATE",
    module: "coordination",
    entityType: "workflow_task",
    entityId: id,
    detail: `${existing.reference_no}: ${existing.status} → ${status}`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ ok: true, status });
}
