import { GraduationCap } from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import {
  StudentAssignments,
  type StudentAssignment,
} from "@/components/dashboard/StudentAssignments";
import { EmptyState } from "@/components/ui/EmptyState";
import { requirePermission } from "@/lib/auth";
import { queryAll, queryOne } from "@/lib/db";

export const dynamic = "force-dynamic";

type StudentRow = {
  id: string;
  full_name: string;
  class_id: string | null;
  class_name: string | null;
};

export default async function SiswaTugasPage() {
  const user = await requirePermission("elearning.view");
  const student = await queryOne<StudentRow>(
    `SELECT s.id, s.full_name, s.class_id, c.name AS class_name
       FROM students s
       LEFT JOIN classes c ON c.id = s.class_id
      WHERE s.user_id = ? AND s.deleted_at IS NULL`,
    [user.id],
  );

  if (!student) {
    return (
      <>
        <PageTitle title="Tugas Saya" description="Daftar tugas e-learning untuk kelas Anda." />
        <EmptyState
          icon={GraduationCap}
          title="Data siswa belum terhubung"
          description="Akun Anda belum terhubung dengan data siswa. Hubungi administrator sekolah."
        />
      </>
    );
  }

  const classRows = await queryAll<{ class_id: string }>(
    "SELECT class_id FROM class_students WHERE student_id = ? AND left_at IS NULL",
    [student.id],
  );
  const classIds = Array.from(
    new Set([student.class_id, ...classRows.map((row) => row.class_id)].filter(Boolean)),
  ) as string[];
  const placeholders = classIds.map(() => "?").join(", ");
  const classFilter = classIds.length
    ? `(a.class_id IN (${placeholders}) OR a.class_id IS NULL)`
    : "a.class_id IS NULL";

  const assignments = await queryAll<StudentAssignment>(
    `SELECT a.id, a.title, a.instructions, a.due_at, a.max_score, a.allowed_file_types,
            sbj.name AS subject_name, cls.name AS class_name, t.full_name AS teacher_name,
            asub.id AS submission_id, asub.file_url, asub.note, asub.submitted_at,
            asub.score, asub.feedback, asub.status
       FROM assignments a
       LEFT JOIN subjects sbj ON sbj.id = a.subject_id
       LEFT JOIN classes cls ON cls.id = a.class_id
       LEFT JOIN teachers t ON t.id = a.teacher_id
       LEFT JOIN assignment_submissions asub
         ON asub.assignment_id = a.id AND asub.student_id = ?
      WHERE ${classFilter}
      ORDER BY CASE WHEN a.due_at IS NULL THEN 1 ELSE 0 END, a.due_at ASC, a.created_at DESC
      LIMIT 200`,
    [student.id, ...classIds],
  );

  return (
    <>
      <PageTitle
        title="Tugas Saya"
        description={`${student.full_name}${student.class_name ? ` · Kelas ${student.class_name}` : ""}`}
      />
      <StudentAssignments assignments={assignments} studentName={student.full_name} />
    </>
  );
}
