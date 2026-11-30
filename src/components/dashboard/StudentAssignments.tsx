"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, ClipboardCheck, ExternalLink, Loader2, Save } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export type StudentAssignment = {
  id: string;
  title: string;
  instructions: string | null;
  due_at: string | null;
  max_score: number;
  allowed_file_types: string | null;
  subject_name: string | null;
  class_name: string | null;
  teacher_name: string | null;
  submission_id: string | null;
  file_url: string | null;
  note: string | null;
  submitted_at: string | null;
  score: number | null;
  feedback: string | null;
  status: string | null;
};

type Draft = { file_url: string; note: string };

function safeHref(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) return value;
  return null;
}

function statusLabel(status: string | null): string {
  if (status === "graded") return "Sudah dinilai";
  if (status === "returned") return "Dikembalikan";
  if (status === "submitted") return "Terkumpul";
  return "Belum dikumpulkan";
}

export function StudentAssignments({
  assignments,
  studentName,
}: {
  assignments: StudentAssignment[];
  studentName: string;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      assignments.map((assignment) => [
        assignment.id,
        { file_url: assignment.file_url ?? "", note: assignment.note ?? "" },
      ]),
    ),
  );
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function update(id: string, patch: Partial<Draft>) {
    setDrafts((current) => {
      const base: Draft = current[id] ?? { file_url: "", note: "" };
      return { ...current, [id]: { ...base, ...patch } };
    });
  }

  async function submit(assignment: StudentAssignment) {
    const draft = drafts[assignment.id];
    if (!draft?.file_url?.trim()) {
      setError("Tautan file wajib diisi.");
      return;
    }
    setSavingId(assignment.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/admin/elearning/assignments/${assignment.id}/submissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignment_id: assignment.id, file_url: draft.file_url, note: draft.note }),
        },
      );
      const data = (await response.json()) as {
        error?: string;
        late?: boolean;
      };
      if (!response.ok) throw new Error(data.error || "Gagal mengumpulkan tugas.");
      setNotice(
        data.late
          ? "Tugas berhasil dikumpulkan (terlambat)."
          : "Tugas berhasil dikumpulkan.",
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengumpulkan tugas.");
    } finally {
      setSavingId("");
    }
  }

  if (assignments.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Belum ada tugas"
        description="Belum ada tugas untuk kelas Anda saat ini."
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Daftar tugas untuk {studentName}. Tautan file diisi sebagai URL atau path teks, bukan unggahan file.
      </p>
      {error && <p className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
      {notice && !error && (
        <p className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success">{notice}</p>
      )}
      {assignments.map((assignment) => {
        const draft = drafts[assignment.id] ?? { file_url: "", note: "" };
        const href = safeHref(assignment.file_url);
        const due = assignment.due_at ? new Date(assignment.due_at) : null;
        const overdue = due !== null && !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
        return (
          <div key={assignment.id} className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-ink">{assignment.title}</h2>
                <p className="mt-1 text-xs text-muted">
                  {assignment.subject_name || "Mata pelajaran belum diatur"}
                  {assignment.teacher_name ? ` · ${assignment.teacher_name}` : ""}
                  {assignment.class_name ? ` · ${assignment.class_name}` : " · Tugas umum"}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                  assignment.status
                    ? "bg-success/10 text-success"
                    : overdue
                      ? "bg-warning/10 text-warning"
                      : "bg-navy-50 text-navy-900"
                }`}
              >
                {statusLabel(assignment.status)}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              {assignment.due_at && (
                <span>Tenggat: {assignment.due_at.replace("T", " ")}{overdue && !assignment.status ? " (terlambat)" : ""}</span>
              )}
              <span>Nilai maksimal: {assignment.max_score}</span>
              {assignment.allowed_file_types && <span>Jenis file: {assignment.allowed_file_types}</span>}
            </div>

            {assignment.instructions && (
              <p className="mt-3 whitespace-pre-line rounded-xl bg-canvas p-3 text-sm text-muted">
                {assignment.instructions}
              </p>
            )}

            {assignment.submission_id && (
              <div className="mt-4 rounded-xl border border-line bg-canvas p-3 text-xs text-muted">
                <p className="flex items-center gap-1.5 font-bold text-ink">
                  <ClipboardCheck className="h-3.5 w-3.5" /> Pengumpulan Anda
                </p>
                {href ? (
                  <a href={href} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-brand-blue hover:underline">
                    Lihat file terkirim <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="mt-1">{assignment.file_url || "Tanpa tautan file"}</p>
                )}
                {assignment.note && <p className="mt-1">Catatan: {assignment.note}</p>}
                {assignment.submitted_at && <p className="mt-1">Dikirim: {assignment.submitted_at}</p>}
                {assignment.score !== null && (
                  <p className="mt-1 font-bold text-navy-900">Nilai: {assignment.score} / {assignment.max_score}</p>
                )}
                {assignment.feedback && <p className="mt-1">Masukan guru: {assignment.feedback}</p>}
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor={`file-${assignment.id}`}>Tautan File</label>
                <input
                  id={`file-${assignment.id}`}
                  className="input"
                  placeholder="https://... atau /path/file.pdf"
                  value={draft.file_url}
                  onChange={(event) => update(assignment.id, { file_url: event.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor={`note-${assignment.id}`}>Catatan (opsional)</label>
                <textarea
                  id={`note-${assignment.id}`}
                  className="input"
                  rows={2}
                  maxLength={2000}
                  value={draft.note}
                  onChange={(event) => update(assignment.id, { note: event.target.value })}
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => void submit(assignment)}
                disabled={savingId === assignment.id}
                className="btn-blue px-3 py-2 text-xs disabled:opacity-60"
              >
                {savingId === assignment.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {assignment.submission_id ? "Perbarui Pengumpulan" : "Kumpulkan Tugas"}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
