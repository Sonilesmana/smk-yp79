import Link from "next/link";
import { Bell } from "lucide-react";
import { AnakList, type AnakItem } from "@/components/dashboard/AnakList";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requireAnyRole } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AnakSiswaPage() {
  const user = await requireAnyRole(["orang_tua"]);
  const parent = await queryOne<{ id: string }>("SELECT id FROM parents WHERE user_id = ?", [user.id]);

  const children: AnakItem[] = parent
    ? await queryAll<AnakItem>(
        `SELECT s.id, s.nis, s.full_name, s.status, s.photo_url,
                c.name AS class_name, d.name AS department_name,
                ps.relation, ps.verified_at
           FROM parent_student ps
           JOIN students s ON s.id = ps.student_id AND s.deleted_at IS NULL
           LEFT JOIN classes c ON c.id = s.class_id
           LEFT JOIN departments d ON d.id = s.department_id
          WHERE ps.parent_id = ? AND ps.verified_at IS NOT NULL
          ORDER BY s.full_name`,
        [parent.id],
      )
    : [];

  return (
    <>
      <PageTitle
        title="Data Anak"
        description="Pilih anak untuk melihat kehadiran, nilai, dan tugas yang tercatat."
        action={
          <Link href="/dashboard/notifikasi" className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted transition hover:border-brand-blue/40 hover:text-brand-blue">
            <Bell className="h-3.5 w-3.5" /> Notifikasi
          </Link>
        }
      />
      <AnakList items={children} />
    </>
  );
}
