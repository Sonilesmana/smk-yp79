import { queryAll } from "@/lib/db";

export type SelectOption = { value: string; label: string };

/** Pilihan select yang sumber datanya berasal dari database. */
export async function getReferenceOptions(reference: string): Promise<SelectOption[]> {
  let rows: { id: string; label: string }[] = [];

  switch (reference) {
    case "academic-years":
      rows = await queryAll<{ id: string; label: string }>(
        "SELECT id, name AS label FROM academic_years ORDER BY name DESC",
      );
      break;
    case "semesters":
      rows = await queryAll<{ id: string; label: string }>(
        `SELECT s.id, s.name || ' · ' || ay.name AS label
           FROM semesters s JOIN academic_years ay ON ay.id = s.academic_year_id
          ORDER BY ay.name DESC, s.term DESC`,
      );
      break;
    case "departments":
      rows = await queryAll<{ id: string; label: string }>(
        "SELECT id, name AS label FROM departments WHERE is_active = 1 ORDER BY name",
      );
      break;
    case "classes":
      rows = await queryAll<{ id: string; label: string }>(
        `SELECT c.id, c.name || CASE WHEN ay.name IS NULL THEN '' ELSE ' · ' || ay.name END AS label
           FROM classes c LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
          WHERE c.is_active = 1
          ORDER BY c.name`,
      );
      break;
    case "teachers":
      rows = await queryAll<{ id: string; label: string }>(
        `SELECT id, full_name AS label FROM teachers
          WHERE is_active = 1 AND deleted_at IS NULL ORDER BY full_name`,
      );
      break;
    case "students":
      rows = await queryAll<{ id: string; label: string }>(
        `SELECT id, full_name || ' · ' || nis AS label FROM students
          WHERE deleted_at IS NULL ORDER BY full_name LIMIT 2000`,
      );
      break;
    default:
      return [];
  }

  return rows.map((row) => ({ value: row.id, label: row.label }));
}

/** Semua pilihan yang dibutuhkan oleh satu resource, dikirim ke client component. */
export async function getOptionsForResource(
  references: string[],
): Promise<Record<string, SelectOption[]>> {
  const unique = Array.from(new Set(references)).filter(Boolean);
  const entries = await Promise.all(
    unique.map(async (reference) => [reference, await getReferenceOptions(reference)] as const),
  );
  return Object.fromEntries(entries);
}
