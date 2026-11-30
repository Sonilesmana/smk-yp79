import { AttendanceCheckInForm } from "@/components/dashboard/AttendanceCheckInForm";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PresensiPage() {
  const user = await requirePermission("attendance.view");

  return (
    <>
      <PageTitle
        title="Presensi Siswa"
        description={`Input presensi manual oleh ${user.full_name}.`}
      />
      <AttendanceCheckInForm />
    </>
  );
}
