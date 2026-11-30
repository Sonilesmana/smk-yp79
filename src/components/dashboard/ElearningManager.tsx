"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookMarked,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

type OptionRow = {
  id: string;
  name?: string;
  full_name?: string;
  academic_year_id?: string | null;
};

type Options = {
  academicYears: OptionRow[];
  semesters: OptionRow[];
  subjects: OptionRow[];
  classes: OptionRow[];
  teachers: OptionRow[];
};

type Material = Record<string, unknown> & {
  id: string;
  title: string;
  description?: string | null;
  file_url?: string | null;
  file_type?: string | null;
  file_size?: number | null;
  subject_id?: string | null;
  class_id?: string | null;
  teacher_id?: string | null;
  academic_year_id?: string | null;
  semester_id?: string | null;
  subject_name?: string | null;
  class_name?: string | null;
  teacher_name?: string | null;
};

type Assignment = Record<string, unknown> & {
  id: string;
  title: string;
  instructions?: string | null;
  due_at?: string | null;
  max_score: number;
  subject_id?: string | null;
  class_id?: string | null;
  teacher_id?: string | null;
  academic_year_id?: string | null;
  semester_id?: string | null;
  subject_name?: string | null;
  class_name?: string | null;
  teacher_name?: string | null;
  submission_count?: number;
};

type Submission = {
  id: string;
  assignment_id: string;
  student_id: string;
  student_name: string;
  nis: string | null;
  file_url: string | null;
  note: string | null;
  submitted_at: string;
  score: number | null;
  feedback: string | null;
  status: string;
  assignment_title: string | null;
  max_score: number;
};

type FormState = Record<string, string>;
type GradeDraft = { score: string; feedback: string; status: "graded" | "returned" };

const emptyOptions: Options = {
  academicYears: [],
  semesters: [],
  subjects: [],
  classes: [],
  teachers: [],
};

async function readJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Terjadi kesalahan.");
  return data;
}

function text(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

function safeHref(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) return value;
  return null;
}

function initialMaterial(): FormState {
  return {
    title: "",
    description: "",
    file_url: "",
    file_type: "",
    file_size: "",
    subject_id: "",
    class_id: "",
    teacher_id: "",
    academic_year_id: "",
    semester_id: "",
  };
}

function initialAssignment(): FormState {
  return {
    title: "",
    instructions: "",
    subject_id: "",
    class_id: "",
    teacher_id: "",
    academic_year_id: "",
    semester_id: "",
    due_at: "",
    max_score: "100",
    allowed_file_types: "",
    max_file_size: "",
  };
}

function toForm(row: Record<string, unknown>, keys: string[]): FormState {
  return Object.fromEntries(keys.map((key) => [key, text(row[key])]));
}

export function ElearningManager({ canManage }: { canManage: boolean }) {
  const [tab, setTab] = useState<"materi" | "tugas" | "pengumpulan">("materi");
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [grades, setGrades] = useState<Record<string, GradeDraft>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [editingMaterial, setEditingMaterial] = useState<Material | "new" | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | "new" | null>(null);
  const [materialForm, setMaterialForm] = useState<FormState>(initialMaterial());
  const [assignmentForm, setAssignmentForm] = useState<FormState>(initialAssignment());

  const loadOptions = useCallback(async () => {
    try {
      setOptions(await readJson<Options>(await fetch("/api/admin/options/elearning")));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pilihan.");
    }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [materialData, assignmentData] = await Promise.all([
        readJson<{ rows: Material[] }>(await fetch("/api/admin/elearning/materials")),
        readJson<{ rows: Assignment[] }>(await fetch("/api/admin/elearning/assignments")),
      ]);
      const materialRows = materialData.rows ?? [];
      const assignmentRows = assignmentData.rows ?? [];
      setMaterials(materialRows);
      setAssignments(assignmentRows);

      const submissionPages = await Promise.all(
        assignmentRows.slice(0, 100).map(async (assignment) => {
          const data = await readJson<{ rows: Submission[] }>(
            await fetch(`/api/admin/elearning/assignments/${assignment.id}/submissions`),
          );
          return data.rows ?? [];
        }),
      );
      setSubmissions(submissionPages.flat());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data e-learning.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    void reload();
  }, [reload, refresh]);

  useEffect(() => {
    const next: Record<string, GradeDraft> = {};
    for (const row of submissions) {
      next[row.id] = {
        score: row.score === null ? "" : String(row.score),
        feedback: row.feedback ?? "",
        status: row.status === "returned" ? "returned" : "graded",
      };
    }
    setGrades(next);
  }, [submissions]);

  const assignmentNames = useMemo(
    () => new Map(assignments.map((assignment) => [assignment.id, assignment.title])),
    [assignments],
  );

  function selectOptions(rows: OptionRow[], labelKey: "name" | "full_name" = "name") {
    return rows.map((row) => ({ value: row.id, label: String(row[labelKey] ?? row.id) }));
  }

  function openMaterial(row: Material | "new") {
    setMaterialForm(
      row === "new"
        ? initialMaterial()
        : toForm(row, Object.keys(initialMaterial())),
    );
    setEditingMaterial(row);
    setNotice("");
  }

  function openAssignment(row: Assignment | "new") {
    setAssignmentForm(
      row === "new"
        ? initialAssignment()
        : toForm(row, Object.keys(initialAssignment())),
    );
    setEditingAssignment(row);
    setNotice("");
  }

  async function saveMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingMaterial) return;
    setSaving(true);
    setError("");
    const id = editingMaterial === "new" ? null : editingMaterial.id;
    try {
      await readJson(
        await fetch(`/api/admin/elearning/materials${id ? `/${id}` : ""}`, {
          method: id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...materialForm,
            file_size: materialForm.file_size ? Number(materialForm.file_size) : null,
          }),
        }),
      );
      setEditingMaterial(null);
      setNotice(id ? "Materi diperbarui." : "Materi ditambahkan.");
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan materi.");
    } finally {
      setSaving(false);
    }
  }

  async function saveAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingAssignment) return;
    setSaving(true);
    setError("");
    const id = editingAssignment === "new" ? null : editingAssignment.id;
    try {
      await readJson(
        await fetch(`/api/admin/elearning/assignments${id ? `/${id}` : ""}`, {
          method: id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...assignmentForm,
            max_score: Number(assignmentForm.max_score) || 100,
            max_file_size: assignmentForm.max_file_size ? Number(assignmentForm.max_file_size) : null,
            due_at: assignmentForm.due_at || null,
          }),
        }),
      );
      setEditingAssignment(null);
      setNotice(id ? "Tugas diperbarui." : "Tugas ditambahkan.");
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan tugas.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(kind: "materials" | "assignments", id: string, label: string) {
    if (!window.confirm(`Hapus ${label}? Tindakan ini tidak dapat dibatalkan.`)) return;
    setError("");
    try {
      await readJson(await fetch(`/api/admin/elearning/${kind}/${id}`, { method: "DELETE" }));
      setNotice("Data berhasil dihapus.");
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus data.");
    }
  }

  function updateGrade(id: string, patch: Partial<GradeDraft>) {
    setGrades((current) => {
      const base: GradeDraft = current[id] ?? { score: "", feedback: "", status: "graded" };
      return { ...current, [id]: { ...base, ...patch } };
    });
  }

  async function saveGrade(submission: Submission) {
    const draft = grades[submission.id];
    if (!draft || draft.score === "") {
      setError("Isi nilai sebelum menyimpan.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await readJson(
        await fetch(`/api/admin/elearning/submissions/${submission.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: Number(draft.score),
            feedback: draft.feedback || null,
            status: draft.status,
          }),
        }),
      );
      setNotice("Penilaian berhasil disimpan.");
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan penilaian.");
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    { key: "materi" as const, label: "Materi", icon: BookMarked },
    { key: "tugas" as const, label: "Tugas", icon: FileText },
    { key: "pengumpulan" as const, label: "Pengumpulan", icon: ClipboardCheck },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <div className="flex gap-1">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold ${
                tab === key
                  ? "border-brand-blue text-brand-blue"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
              {key === "pengumpulan" && submissions.length > 0 && (
                <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[10px] text-navy-900">
                  {submissions.length}
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRefresh((value) => value + 1)}
          className="mb-2 inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:bg-canvas"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Segarkan
        </button>
      </div>

      {error && <p className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
      {notice && !error && (
        <p className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success">{notice}</p>
      )}

      {loading ? (
        <div className="surface-card flex items-center justify-center gap-2 py-16 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat data e-learning...
        </div>
      ) : tab === "materi" ? (
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line p-5">
            <div>
              <h2 className="text-sm font-extrabold text-ink">Materi Pembelajaran</h2>
              <p className="mt-1 text-xs text-muted">Tautan file diisi sebagai teks URL atau path, bukan unggahan.</p>
            </div>
            {canManage && (
              <button type="button" onClick={() => openMaterial("new")} className="btn-blue px-3 py-2 text-xs">
                <Plus className="h-3.5 w-3.5" /> Tambah Materi
              </button>
            )}
          </div>
          {materials.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={BookMarked} title="Belum ada materi" description="Tambahkan materi pertama untuk dibagikan kepada siswa." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3">Judul</th>
                    <th className="px-5 py-3">Mapel / Kelas</th>
                    <th className="px-5 py-3">Tautan File</th>
                    {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {materials.map((item) => {
                    const href = safeHref(item.file_url);
                    return (
                      <tr key={item.id} className="hover:bg-canvas/60">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-ink">{item.title}</p>
                          {item.description && <p className="text-xs text-muted">{item.description}</p>}
                        </td>
                        <td className="px-5 py-3 text-muted">
                          {item.subject_name || "—"} / {item.class_name || "Semua kelas"}
                        </td>
                        <td className="px-5 py-3 text-xs text-muted">
                          {href ? (
                            <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-blue hover:underline">
                              Buka tautan <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            text(item.file_url) || "—"
                          )}
                        </td>
                        {canManage && (
                          <td className="px-5 py-3">
                            <div className="flex justify-end gap-1.5">
                              <button type="button" onClick={() => openMaterial(item)} className="grid h-8 w-8 place-items-center rounded-lg text-navy-900 hover:bg-navy-50" aria-label="Ubah materi">
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => void remove("materials", item.id, `materi "${item.title}"`)} className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10" aria-label="Hapus materi">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === "tugas" ? (
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line p-5">
            <div>
              <h2 className="text-sm font-extrabold text-ink">Tugas</h2>
              <p className="mt-1 text-xs text-muted">Tenggat dapat diisi dengan format YYYY-MM-DDTHH:MM.</p>
            </div>
            {canManage && (
              <button type="button" onClick={() => openAssignment("new")} className="btn-blue px-3 py-2 text-xs">
                <Plus className="h-3.5 w-3.5" /> Tambah Tugas
              </button>
            )}
          </div>
          {assignments.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={FileText} title="Belum ada tugas" description="Buat tugas pertama untuk diumpulkan siswa." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3">Tugas</th>
                    <th className="px-5 py-3">Kelas / Mapel</th>
                    <th className="px-5 py-3">Tenggat</th>
                    <th className="px-5 py-3">Pengumpulan</th>
                    {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {assignments.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas/60">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-ink">{item.title}</p>
                        <p className="text-xs text-muted">Maks. {item.max_score} poin</p>
                      </td>
                      <td className="px-5 py-3 text-muted">
                        {item.class_name || "Semua kelas"} / {item.subject_name || "—"}
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">{text(item.due_at).replace("T", " ") || "—"}</td>
                      <td className="px-5 py-3 text-xs text-muted">{Number(item.submission_count ?? 0)} siswa</td>
                      {canManage && (
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button type="button" onClick={() => openAssignment(item)} className="grid h-8 w-8 place-items-center rounded-lg text-navy-900 hover:bg-navy-50" aria-label="Ubah tugas">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => void remove("assignments", item.id, `tugas "${item.title}"`)} className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10" aria-label="Hapus tugas">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="border-b border-line p-5">
            <h2 className="text-sm font-extrabold text-ink">Pengumpulan Tugas</h2>
            <p className="mt-1 text-xs text-muted">Periksa tautan tugas siswa, lalu beri nilai dan masukan.</p>
          </div>
          {submissions.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={ClipboardCheck} title="Belum ada pengumpulan" description="Pengumpulan siswa akan muncul di sini setelah mereka mengirim tugas." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">Tugas</th>
                    <th className="px-4 py-3">Siswa</th>
                    <th className="px-4 py-3">File & Catatan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Nilai</th>
                    {canManage && <th className="px-4 py-3">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {submissions.map((item) => {
                    const draft = grades[item.id];
                    const href = safeHref(item.file_url);
                    return (
                      <tr key={item.id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3 text-xs font-semibold text-ink">
                          {item.assignment_title || assignmentNames.get(item.assignment_id) || "Tugas"}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink">{item.student_name}</p>
                          <p className="text-[11px] text-muted">NIS {item.nis || "—"}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">
                          {href ? (
                            <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-blue hover:underline">
                              Lihat file <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span>{text(item.file_url) || "Tanpa file"}</span>
                          )}
                          {item.note && <p className="mt-1 max-w-[220px]">{item.note}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                            item.status === "graded"
                              ? "bg-success/10 text-success"
                              : item.status === "returned"
                                ? "bg-warning/10 text-warning"
                                : "bg-navy-50 text-navy-900"
                          }`}>
                            {item.status === "graded" ? "Dinilai" : item.status === "returned" ? "Dikembalikan" : "Terkumpul"}
                          </span>
                          <p className="mt-1 text-[10px] text-muted">{item.submitted_at}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-ink">
                            {item.score === null ? "—" : `${item.score} / ${item.max_score}`}
                          </p>
                          {item.feedback && <p className="text-[10px] text-muted">{item.feedback}</p>}
                        </td>
                        {canManage && (
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={item.max_score}
                                step="0.01"
                                className="input w-16 px-2 py-1.5 text-center"
                                value={draft?.score ?? ""}
                                onChange={(event) => updateGrade(item.id, { score: event.target.value })}
                                aria-label={`Nilai ${item.student_name}`}
                              />
                              <input
                                type="text"
                                className="input w-32 px-2 py-1.5 text-xs"
                                placeholder="Masukan"
                                value={draft?.feedback ?? ""}
                                onChange={(event) => updateGrade(item.id, { feedback: event.target.value })}
                                aria-label={`Masukan untuk ${item.student_name}`}
                              />
                              <select
                                className="input w-24 px-2 py-1.5 text-xs"
                                value={draft?.status ?? "graded"}
                                onChange={(event) =>
                                  updateGrade(item.id, {
                                    status: event.target.value === "returned" ? "returned" : "graded",
                                  })
                                }
                                aria-label={`Status ${item.student_name}`}
                              >
                                <option value="graded">Dinilai</option>
                                <option value="returned">Kembalikan</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void saveGrade(item)}
                                disabled={saving}
                                className="btn-blue px-2 py-1.5 text-[11px] disabled:opacity-60"
                              >
                                Simpan
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {editingMaterial && (
        <Modal title={editingMaterial === "new" ? "Tambah Materi" : "Ubah Materi"} onClose={() => setEditingMaterial(null)}>
          <form onSubmit={(event) => void saveMaterial(event)} className="space-y-4">
            <Field label="Judul Materi" required>
              <input className="input" required maxLength={200} value={materialForm.title} onChange={(event) => setMaterialForm((current) => ({ ...current, title: event.target.value }))} />
            </Field>
            <Field label="Deskripsi">
              <textarea className="input" rows={3} maxLength={2000} value={materialForm.description} onChange={(event) => setMaterialForm((current) => ({ ...current, description: event.target.value }))} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tautan File" help="URL http(s) atau path, tanpa unggahan file.">
                <input className="input" value={materialForm.file_url} onChange={(event) => setMaterialForm((current) => ({ ...current, file_url: event.target.value }))} />
              </Field>
              <Field label="Jenis File">
                <input className="input" maxLength={50} value={materialForm.file_type} onChange={(event) => setMaterialForm((current) => ({ ...current, file_type: event.target.value }))} />
              </Field>
              <Field label="Ukuran File (byte)">
                <input type="number" min={0} className="input" value={materialForm.file_size} onChange={(event) => setMaterialForm((current) => ({ ...current, file_size: event.target.value }))} />
              </Field>
              <Field label="Mata Pelajaran">
                <Select value={materialForm.subject_id} options={selectOptions(options.subjects)} onChange={(value) => setMaterialForm((current) => ({ ...current, subject_id: value }))} />
              </Field>
              <Field label="Kelas">
                <Select value={materialForm.class_id} options={selectOptions(options.classes)} onChange={(value) => setMaterialForm((current) => ({ ...current, class_id: value }))} />
              </Field>
              <Field label="Guru">
                <Select value={materialForm.teacher_id} options={selectOptions(options.teachers, "full_name")} onChange={(value) => setMaterialForm((current) => ({ ...current, teacher_id: value }))} />
              </Field>
              <Field label="Tahun Ajaran">
                <Select value={materialForm.academic_year_id} options={selectOptions(options.academicYears)} onChange={(value) => setMaterialForm((current) => ({ ...current, academic_year_id: value, semester_id: "" }))} />
              </Field>
              <Field label="Semester">
                <Select value={materialForm.semester_id} options={selectOptions(options.semesters.filter((item) => !materialForm.academic_year_id || item.academic_year_id === materialForm.academic_year_id))} onChange={(value) => setMaterialForm((current) => ({ ...current, semester_id: value }))} />
              </Field>
            </div>
            <FormActions saving={saving} onClose={() => setEditingMaterial(null)} />
          </form>
        </Modal>
      )}

      {editingAssignment && (
        <Modal title={editingAssignment === "new" ? "Tambah Tugas" : "Ubah Tugas"} onClose={() => setEditingAssignment(null)}>
          <form onSubmit={(event) => void saveAssignment(event)} className="space-y-4">
            <Field label="Judul Tugas" required>
              <input className="input" required maxLength={200} value={assignmentForm.title} onChange={(event) => setAssignmentForm((current) => ({ ...current, title: event.target.value }))} />
            </Field>
            <Field label="Instruksi">
              <textarea className="input" rows={3} maxLength={5000} value={assignmentForm.instructions} onChange={(event) => setAssignmentForm((current) => ({ ...current, instructions: event.target.value }))} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tenggat">
                <input type="datetime-local" className="input" value={assignmentForm.due_at} onChange={(event) => setAssignmentForm((current) => ({ ...current, due_at: event.target.value }))} />
              </Field>
              <Field label="Nilai Maksimal">
                <input type="number" min={1} max={1000} className="input" value={assignmentForm.max_score} onChange={(event) => setAssignmentForm((current) => ({ ...current, max_score: event.target.value }))} />
              </Field>
              <Field label="Jenis File yang Diizinkan">
                <input className="input" maxLength={200} placeholder="pdf,docx" value={assignmentForm.allowed_file_types} onChange={(event) => setAssignmentForm((current) => ({ ...current, allowed_file_types: event.target.value }))} />
              </Field>
              <Field label="Ukuran Maksimal (byte)">
                <input type="number" min={0} className="input" value={assignmentForm.max_file_size} onChange={(event) => setAssignmentForm((current) => ({ ...current, max_file_size: event.target.value }))} />
              </Field>
              <Field label="Mata Pelajaran">
                <Select value={assignmentForm.subject_id} options={selectOptions(options.subjects)} onChange={(value) => setAssignmentForm((current) => ({ ...current, subject_id: value }))} />
              </Field>
              <Field label="Kelas">
                <Select value={assignmentForm.class_id} options={selectOptions(options.classes)} onChange={(value) => setAssignmentForm((current) => ({ ...current, class_id: value }))} />
              </Field>
              <Field label="Guru">
                <Select value={assignmentForm.teacher_id} options={selectOptions(options.teachers, "full_name")} onChange={(value) => setAssignmentForm((current) => ({ ...current, teacher_id: value }))} />
              </Field>
              <Field label="Tahun Ajaran">
                <Select value={assignmentForm.academic_year_id} options={selectOptions(options.academicYears)} onChange={(value) => setAssignmentForm((current) => ({ ...current, academic_year_id: value, semester_id: "" }))} />
              </Field>
              <Field label="Semester">
                <Select value={assignmentForm.semester_id} options={selectOptions(options.semesters.filter((item) => !assignmentForm.academic_year_id || item.academic_year_id === assignmentForm.academic_year_id))} onChange={(value) => setAssignmentForm((current) => ({ ...current, semester_id: value }))} />
              </Field>
            </div>
            <FormActions saving={saving} onClose={() => setEditingAssignment(null)} />
          </form>
        </Modal>
      )}
    </div>
  );
}

function Field({
  label,
  help,
  required = false,
  children,
}: {
  label: string;
  help?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="label">{label}{required && " *"}</label>
      {children}
      {help && <p className="mt-1 text-[11px] text-muted">{help}</p>}
    </div>
  );
}

function Select({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">— Pilih —</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}

function FormActions({ saving, onClose }: { saving: boolean; onClose: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button type="button" onClick={onClose} className="btn-outline">Batal</button>
      <button type="submit" disabled={saving} className="btn-blue disabled:opacity-60">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan"}
      </button>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
      <div className="surface-card my-4 w-full max-w-3xl p-6 shadow-lift">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-ink">{title}</h3>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
