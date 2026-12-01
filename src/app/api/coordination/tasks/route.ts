import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { execute, queryAll } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const runtime = "nodejs";

const createSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(3).max(4000),
  type: z.enum(["task", "report", "request", "approval", "data_request"]),
  recipient_id: z.string().uuid(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional().default("normal"),
  deadline: z.string().trim().max(20).optional().nullable(),
  department_id: z.string().uuid().optional().nullable(),
});

export async function GET() {
  const guard = await apiGuard("coordination.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const user = guard.user;
  const canManage = hasAnyPermission(user.roles, "coordination.manage");

  const tasks = await queryAll<Record<string, unknown>>(
    `SELECT t.*, s.full_name AS sender_name, r.full_name AS recipient_name, d.name AS department_name
       FROM workflow_tasks t
       LEFT JOIN users s ON s.id = t.sender_id
       LEFT JOIN users r ON r.id = t.recipient_id
       LEFT JOIN departments d ON d.id = t.department_id
      WHERE (? = 1 OR t.sender_id = ? OR t.recipient_id = ?)
      ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,
               t.created_at DESC
      LIMIT 200`,
    [canManage ? 1 : 0, user.id, user.id],
  );

  return NextResponse.json({ tasks, canManage });
}

export async function POST(request: Request) {
  const guard = await apiGuard("coordination.view");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali data tugas." }, { status: 422 });
  }
  const data = parsed.data;

  const recipient = await queryAll<{ id: string }>("SELECT id FROM users WHERE id = ?", [data.recipient_id]);
  if (recipient.length === 0) {
    return NextResponse.json({ error: "Penerima tidak ditemukan." }, { status: 404 });
  }

  const year = new Date().getFullYear();
  const counted = await queryAll<{ n: number }>(
    "SELECT COUNT(*) AS n FROM workflow_tasks WHERE reference_no LIKE ?",
    [`KOOR/${year}/%`],
  );
  const sequence = String((Number(counted[0]?.n ?? 0) + 1)).padStart(4, "0");
  const referenceNo = `KOOR/${year}/${sequence}`;
  const id = crypto.randomUUID();

  await execute(
    `INSERT INTO workflow_tasks
      (id, reference_no, title, description, type, priority, sender_id, recipient_id, department_id, deadline, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`,
    [
      id,
      referenceNo,
      data.title,
      data.description,
      data.type,
      data.priority,
      guard.user.id,
      data.recipient_id,
      data.department_id ?? null,
      data.deadline ?? null,
    ],
  );
  await execute(
    `INSERT INTO workflow_history (id, task_id, actor_id, from_status, to_status, note)
     VALUES (?, ?, ?, NULL, 'submitted', ?)`,
    [crypto.randomUUID(), id, guard.user.id, `Tugas dibuat oleh ${guard.user.full_name}`],
  );
  await execute(
    `INSERT INTO notifications (id, user_id, title, body, category, link, is_read)
     VALUES (?, ?, ?, ?, 'koordinasi', ?, 0)`,
    [
      crypto.randomUUID(),
      data.recipient_id,
      `Tugas baru: ${referenceNo}`,
      data.title,
      "/dashboard/koordinasi",
    ],
  );
  await logAudit({
    userId: guard.user.id,
    action: "WORKFLOW_TASK_CREATE",
    module: "coordination",
    entityType: "workflow_task",
    entityId: id,
    detail: `${referenceNo} → ${data.recipient_id}`,
    ipAddress: clientIp(request.headers),
  });

  return NextResponse.json({ ok: true, id, referenceNo }, { status: 201 });
}
