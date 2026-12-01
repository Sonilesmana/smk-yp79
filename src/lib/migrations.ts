import { db } from "@/lib/db";
import { ALL_PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS, ROLES } from "@/lib/rbac";

/**
 * DDL idempoten untuk fitur Fase 1–2. Disimpan di kode agar dapat dijalankan
 * dari dashboard super admin pada database produksi (Turso) tanpa mengakses
 * sistem file serverless.
 */
const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL REFERENCES roles(name),
  scope_type TEXT NOT NULL DEFAULT 'school',
  scope_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, role, scope_type, scope_id)
);
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);

CREATE TABLE IF NOT EXISTS workflow_tasks (
  id TEXT PRIMARY KEY,
  reference_no TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('task', 'report', 'request', 'approval', 'data_request')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  class_id TEXT REFERENCES classes(id) ON DELETE SET NULL,
  program_id TEXT REFERENCES school_programs(id) ON DELETE SET NULL,
  deadline TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewing', 'needs_revision', 'approved', 'rejected', 'in_progress', 'completed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_workflow_tasks_recipient ON workflow_tasks(recipient_id, status);
CREATE INDEX IF NOT EXISTS idx_workflow_tasks_sender ON workflow_tasks(sender_id, status);

CREATE TABLE IF NOT EXISTS workflow_approvals (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES workflow_tasks(id) ON DELETE CASCADE,
  approver_id TEXT NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  note TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workflow_history (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES workflow_tasks(id) ON DELETE CASCADE,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_workflow_history_task ON workflow_history(task_id, created_at);

CREATE TABLE IF NOT EXISTS coordination_messages (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES workflow_tasks(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS meeting_agendas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  agenda_date TEXT NOT NULL,
  location TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS meeting_minutes (
  id TEXT PRIMARY KEY,
  agenda_id TEXT NOT NULL REFERENCES meeting_agendas(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  follow_up_task_id TEXT REFERENCES workflow_tasks(id) ON DELETE SET NULL,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS school_programs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  academic_year_id TEXT REFERENCES academic_years(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'in_progress', 'completed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS program_progress (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES school_programs(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  budget REAL,
  documentation_url TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_program_progress_program ON program_progress(program_id, created_at);
`;

export async function runSystemMigration(): Promise<{
  roles: number;
  permissions: number;
  rolePermissions: number;
  userRoles: number;
}> {
  await db.executeMultiple(MIGRATION_SQL);

  for (const role of ROLES) {
    await db.execute({
      sql: "INSERT OR IGNORE INTO roles (id, name, label, description) VALUES (?, ?, ?, ?)",
      args: [crypto.randomUUID(), role, ROLE_LABELS[role], `Role ${ROLE_LABELS[role]}`],
    });
  }

  for (const permission of ALL_PERMISSIONS) {
    await db.execute({
      sql: "INSERT OR IGNORE INTO permissions (id, key, label, module) VALUES (?, ?, ?, ?)",
      args: [
        crypto.randomUUID(),
        permission,
        permission.replace(/\./g, " "),
        permission.split(".")[0],
      ],
    });
  }

  let rolePermissions = 0;
  for (const role of ROLES) {
    for (const permission of ROLE_PERMISSIONS[role]) {
      await db.execute({
        sql: `INSERT OR IGNORE INTO role_permissions (role_id, permission_key)
              SELECT id, ? FROM roles WHERE name = ?`,
        args: [permission, role],
      });
      rolePermissions += 1;
    }
  }

  let userRoles = 0;
  for (const role of ROLES) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO user_roles (user_id, role, scope_type, scope_id)
            SELECT id, ?, 'school', '' FROM users WHERE role = ? AND deleted_at IS NULL`,
      args: [role, role],
    });
    userRoles += 1;
  }

  const [roleCount, permissionCount] = await Promise.all([
    db.execute("SELECT COUNT(*) AS n FROM roles"),
    db.execute("SELECT COUNT(*) AS n FROM permissions"),
  ]);

  return {
    roles: Number(roleCount.rows[0]?.n ?? 0),
    permissions: Number(permissionCount.rows[0]?.n ?? 0),
    rolePermissions,
    userRoles,
  };
}
