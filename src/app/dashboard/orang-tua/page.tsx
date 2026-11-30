import { UserRound } from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAnyRole } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OrangTuaDashboard() {
  const user = await requireAnyRole(["orang_tua", "super_admin", "admin_sekolah"]);
  let children: { id: string; full_name: string; nis: string; class_name: string | null; status: string | null }[] = [];

  try {
    const parent = await queryOne<{ id: string }>(
      "SELECT id FROM parents WHERE user_id = ? AND is_verified = 1",
      [user.id],
    );
    if (parent) {
      children = await queryAll<typeof children[number]>(
        `SELECT s.id, s.full_name, s.nis, c.name AS class_name, ar.status
           FROM parent_student ps
           JOIN students s ON s.id = ps.student_id
           LEFT JOIN classes c ON c.id = s.class_id
           LEFT JOIN attendance_records ar ON ar.student_id = s.id
          WHERE ps.parent_id = ?
          LIMIT 5`,
        [parent.id],
      );
    }
  } catch {
    // Empty state.
  }

  return (
    <>
      <PageTitle title="Dashboard Orang Tua" description="Pantau kehadiran dan perkembangan belajar anak." />
      {children.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {children.map((child) => (
            <div key={child.id} className="surface-card p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-900">
                  <UserRound className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">{child.full_name}</p>
                  <p className="text-xs text-muted">NIS {child.nis} · {child.class_name || "Kelas belum ditentukan"}</p>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted">Status absensi tercatat: {child.status || "Belum ada catatan"}</p>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={UserRound}
          title="Belum ada data anak yang terhubung"
          description="Relasi orang tua dan siswa harus diverifikasi administrator sebelum data ditampilkan."
        />
      )}
    </>
  );
}
