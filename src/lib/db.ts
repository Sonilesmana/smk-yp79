import path from "node:path";
import { createClient, type Client, type Value } from "@libsql/client";

function resolveUrl(): { url: string; authToken?: string } {
  const configured = process.env.TURSO_DATABASE_URL?.trim();
  if (configured && !configured.startsWith("file:")) {
    return {
      url: configured,
      authToken: process.env.TURSO_AUTH_TOKEN || undefined,
    };
  }
  const relative = configured?.replace(/^file:/, "") || "data/smk-yp79.db";
  const absolute = path.isAbsolute(relative)
    ? relative
    : path.resolve(/* turbopackIgnore: true */ process.cwd(), relative);
  return { url: `file:${absolute.replace(/\\/g, "/")}` };
}

function createDb(): Client {
  return createClient(resolveUrl());
}

const globalForDb = globalThis as unknown as { __smkDb?: Client };

export const db = globalForDb.__smkDb ?? createDb();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__smkDb = db;
}

/** libSQL mengembalikan objek Row khusus; salin ke objek biasa agar aman
 * dilewatkan dari Server Component ke Client Component. */
function plainRow<T>(row: Record<string, unknown>): T {
  return { ...row } as T;
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  args: Value[] = [],
): Promise<T | null> {
  const result = await db.execute({ sql, args });
  const row = result.rows[0];
  return row ? plainRow<T>(row as unknown as Record<string, unknown>) : null;
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  args: Value[] = [],
): Promise<T[]> {
  const result = await db.execute({ sql, args });
  return result.rows.map((row) =>
    plainRow<T>(row as unknown as Record<string, unknown>),
  );
}

export async function execute(sql: string, args: Value[] = []) {
  return db.execute({ sql, args });
}
