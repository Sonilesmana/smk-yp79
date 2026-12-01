import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AttendanceRecordsTable } from "@/components/dashboard/AttendanceRecordsTable";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

type Option = { value: string; label: string };

type SessionInfo = {
  id: string;
  code: string;
  session_date: string;
  start_time: string;
  class_name: string | null;
  subject_name: string | null;
};

export default async function AttendanceRecordsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("attendance.view");
  const { id } = await params;
  const canManage = hasAnyPermission(user.roles, "attendance.manage");

  let session: SessionInfo | null = null;
  let studentOptions: Option[] = [];
  let dbError = false;

  try {
    session = await queryOne<SessionInfo>(
      `SELECT s.id, s.code, s.session_date, s.start_time,
              c.name AS class_name, su.name AS subject_name
         FROM attendance_sessions s
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN subjects su ON su.id = s.subject_id
        WHERE s.id = ?`,
      [id],
    );
    if (session && canManage) {
      const students = await queryAll<{ id: string; label: string }>(
        `SELECT id, full_name || ' · ' || nis AS label FROM students
          WHERE deleted_at IS NULL ORDER BY full_name LIMIT 1000`,
      );
      studentOptions = students.map((row) => ({ value: row.id, label: row.label }));
    }
  } catch {
    dbError = true;
  }

  const backAction = (
    <Link href="/dashboard/attendance/sesi" className="btn-outline py-2 text-xs">
      <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Sesi
    </Link>
  );

  if (!session) {
    return (
      <>
        <PageTitle
          title="Rekap Presensi"
          description={dbError ? "Data belum dapat dimuat." : "Sesi tidak ditemukan."}
          action={backAction}
        />
        <div className="surface-card px-6 py-14 text-center">
          <p className="text-sm text-muted">
            {dbError
              ? "Data presensi belum tersedia. Silakan coba lagi nanti."
              : "Sesi yang diminta tidak ditemukan."}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageTitle
        title={`Rekap Presensi · ${session.code}`}
        description={`${session.class_name || "Kelas tidak diketahui"} · ${session.subject_name || "Mapel tidak diketahui"} · ${session.session_date} ${session.start_time}`}
        action={backAction}
      />
      <AttendanceRecordsTable
        sessionId={session.id}
        canManage={canManage}
        studentOptions={studentOptions}
      />
    </>
  );
}
