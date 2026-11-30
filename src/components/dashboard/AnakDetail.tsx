import { BookOpen, CalendarCheck, GraduationCap, UserRound } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export type AnakDetailStudent = {
  id: string;
  nis: string;
  full_name: string;
  status: string;
  photo_url: string | null;
  class_name: string | null;
  department_name: string | null;
  relation: string;
  verified_at: string;
};

export type AttendanceRow = {
  id: string;
  status: string;
  scanned_at: string;
  session_date: string;
  start_time: string;
  subject_name: string | null;
  class_name: string | null;
};

export type GradeRow = {
  subject_id: string;
  subject_name: string;
  kkm: number;
  grade_count: number;
  average: number | null;
};

export type AssignmentRow = {
  id: string;
  title: string;
  due_at: string | null;
  max_score: number;
  submission_status: string;
  submitted_at: string | null;
  score: number | null;
  feedback: string | null;
};

const attendanceLabels: Record<string, string> = {
  present: "Hadir",
  late: "Terlambat",
  sick: "Sakit",
  permit: "Izin",
  absent: "Alfa",
};

const submissionLabels: Record<string, string> = {
  "belum dikumpulkan": "Belum dikumpulkan",
  draft: "Draft",
  submitted: "Terkumpul",
  graded: "Dinilai",
  returned: "Dikembalikan",
};

export function AnakDetail({
  student,
  attendance,
  grades,
  assignments,
}: {
  student: AnakDetailStudent;
  attendance: {
    summary: { total: number; hadir: number; izin: number; alfa: number; percentage: number };
    recent: AttendanceRow[];
  };
  grades: { overallAverage: number; subjects: GradeRow[] };
  assignments: AssignmentRow[];
}) {
  return (
    <div className="space-y-6">
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-navy-50 text-navy-900">
            <UserRound className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-ink">{student.full_name}</h2>
            <p className="text-sm text-muted">
              NIS {student.nis} · {student.class_name || "Kelas belum ditentukan"} · {student.department_name || "Program keahlian belum ditentukan"}
            </p>
            <p className="mt-1 text-xs text-muted">
              Hubungan: {student.relation} · Tautan diverifikasi {formatDate(student.verified_at)}
            </p>
          </div>
        </div>
      </section>

      <section className="surface-card p-6">
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-4 w-4 text-navy-900" />
          <h2 className="text-sm font-bold text-ink">Ringkasan Kehadiran</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Total catatan", value: attendance.summary.total },
            { label: "Hadir / terlambat", value: attendance.summary.hadir },
            { label: "Sakit / izin", value: attendance.summary.izin },
            { label: "Alfa", value: attendance.summary.alfa },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-canvas p-4">
              <p className="text-[11px] font-semibold text-muted">{item.label}</p>
              <p className="mt-1 text-xl font-extrabold text-ink">{item.value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-muted">
            <span>Persentase hadir / terlambat</span>
            <span>{attendance.summary.percentage}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-success" style={{ width: `${Math.min(100, Math.max(0, attendance.summary.percentage))}%` }} />
          </div>
        </div>
        {attendance.recent.length > 0 ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                <tr>
                  {["Tanggal", "Sesi", "Mata Pelajaran", "Status"].map((head) => (
                    <th key={head} className="px-4 py-2.5">{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {attendance.recent.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 text-xs text-muted">{formatDate(row.session_date)}</td>
                    <td className="px-4 py-2.5 text-xs text-muted">{row.start_time}</td>
                    <td className="px-4 py-2.5 text-muted">{row.subject_name || "—"}</td>
                    <td className="px-4 py-2.5 font-semibold text-ink">{attendanceLabels[row.status] || row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState icon={CalendarCheck} title="Belum ada catatan kehadiran" description="Catatan absensi akan muncul setelah sesi pencatatan di kelas." />
          </div>
        )}
      </section>

      <section className="surface-card p-6">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-navy-900" />
          <h2 className="text-sm font-bold text-ink">Ringkasan Nilai</h2>
        </div>
        <p className="mt-2 text-xs text-muted">
          Rata-rata dihitung dari bobot komponen nilai: SUM(nilai × bobot) / SUM(bobot). Saat ini rata-rata keseluruhan:{" "}
          <strong className="text-ink">{grades.overallAverage}</strong>.
        </p>
        {grades.subjects.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                <tr>
                  {["Mata Pelajaran", "Jumlah Nilai", "KKM", "Rata-rata"].map((head) => (
                    <th key={head} className="px-4 py-2.5">{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {grades.subjects.map((row) => (
                  <tr key={row.subject_id}>
                    <td className="px-4 py-2.5 font-semibold text-ink">{row.subject_name}</td>
                    <td className="px-4 py-2.5 text-muted">{row.grade_count}</td>
                    <td className="px-4 py-2.5 text-muted">{row.kkm}</td>
                    <td className="px-4 py-2.5 font-bold text-ink">{row.average ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState icon={GraduationCap} title="Belum ada nilai" description="Nilai akan muncul setelah guru menginput penilaian dengan komponen bobot." />
          </div>
        )}
      </section>

      <section className="surface-card p-6">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-navy-900" />
          <h2 className="text-sm font-bold text-ink">Tugas yang Diberikan</h2>
        </div>
        {assignments.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                <tr>
                  {["Tugas", "Batas Waktu", "Status", "Nilai", "Masukan"].map((head) => (
                    <th key={head} className="px-4 py-2.5">{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {assignments.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-semibold text-ink">{row.title}</td>
                    <td className="px-4 py-2.5 text-xs text-muted">{formatDate(row.due_at)}</td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-lg bg-navy-50 px-2 py-1 text-[11px] font-bold text-navy-900">
                        {submissionLabels[row.submission_status] || row.submission_status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{row.score ?? "—"}</td>
                    <td className="px-4 py-2.5 text-xs text-muted">{row.feedback || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <EmptyState icon={BookOpen} title="Belum ada tugas" description="Tugas dari guru untuk kelas anak Anda akan ditampilkan di sini." />
          </div>
        )}
      </section>
    </div>
  );
}
