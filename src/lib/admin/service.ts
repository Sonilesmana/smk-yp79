import type { Value } from "@libsql/client";
import { logAudit } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { getResource, type ResourceDef } from "./resources";

export async function validateReferences(
  resource: ResourceDef,
  data: Record<string, unknown>,
): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  for (const field of resource.fields) {
    if (!field.reference) continue;
    const value = data[field.key];
    if (!value) continue;
    const reference = getResource(field.reference);
    if (!reference) continue;
    const found = await queryOne<{ id: string }>(
      `SELECT id FROM ${reference.table} WHERE id = ?`,
      [value as Value],
    );
    if (!found) errors[field.key] = "Data referensi tidak ditemukan.";
  }
  return errors;
}

export async function createRow(
  resource: ResourceDef,
  data: Record<string, unknown>,
  userId: string,
  ipAddress: string | null,
): Promise<string> {
  const payload: Record<string, unknown> = { ...data, id: crypto.randomUUID() };
  if (resource.key === "students") payload.qr_token = crypto.randomUUID();
  if (resource.key === "programs") payload.is_placeholder = 0;

  const columns = Object.keys(payload);
  await execute(
    `INSERT INTO ${resource.table} (${columns.join(", ")})
     VALUES (${columns.map(() => "?").join(", ")})`,
    columns.map((column) => payload[column] as Value),
  );

  await logAudit({
    userId,
    action: `${resource.key.toUpperCase()}_CREATE`,
    module: "administration",
    entityType: resource.key,
    entityId: String(payload.id),
    detail: `Data ${resource.singular} ditambahkan`,
    ipAddress,
  });
  return String(payload.id);
}

export async function updateRow(
  resource: ResourceDef,
  id: string,
  data: Record<string, unknown>,
  userId: string,
  ipAddress: string | null,
): Promise<void> {
  const payload = { ...data };
  if (resource.key === "programs") payload.is_placeholder = 0;
  const columns = Object.keys(payload);
  if (resource.hasUpdatedAt) {
    payload.updated_at = "datetime('now')";
  }

  const assignments = Object.keys(payload).map((column) => {
    if (column === "updated_at") return "updated_at = datetime('now')";
    return `${column} = ?`;
  });
  const args: Value[] = columns
    .filter((column) => column !== "updated_at")
    .map((column) => payload[column] as Value);

  await execute(
    `UPDATE ${resource.table} SET ${assignments.join(", ")} WHERE id = ?`,
    [...args, id],
  );

  await logAudit({
    userId,
    action: `${resource.key.toUpperCase()}_UPDATE`,
    module: "administration",
    entityType: resource.key,
    entityId: id,
    detail: `Data ${resource.singular} diperbarui`,
    ipAddress,
  });
}

export async function deleteRow(
  resource: ResourceDef,
  id: string,
  userId: string,
  ipAddress: string | null,
): Promise<void> {
  if (resource.softDelete) {
    await execute(
      `UPDATE ${resource.table} SET deleted_at = datetime('now') WHERE id = ?`,
      [id],
    );
  } else {
    await execute(`DELETE FROM ${resource.table} WHERE id = ?`, [id]);
  }

  await logAudit({
    userId,
    action: `${resource.key.toUpperCase()}_DELETE`,
    module: "administration",
    entityType: resource.key,
    entityId: id,
    detail: `Data ${resource.singular} dihapus`,
    ipAddress,
  });
}

export function databaseError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("UNIQUE constraint failed")) {
    return "Nilai yang dimasukkan sudah digunakan (kode/NIS/email duplikat).";
  }
  if (message.includes("FOREIGN KEY constraint failed")) {
    return "Data terkait tidak ditemukan atau masih digunakan.";
  }
  return "Gagal menyimpan data. Periksa kembali input Anda.";
}
