"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

type OptionRow = {
  id: string;
  name: string;
  academic_year_id?: string | null;
  term?: number;
  kkm?: number;
  nis?: string;
  full_name?: string;
  class_id?: string | null;
};

type Options = {
  academicYears: OptionRow[];
  semesters: OptionRow[];
  subjects: OptionRow[];
  classes: OptionRow[];
  students: OptionRow[];
};

type ComponentRow = {
  id: string;
  name: string;
  weight: number;
  sort_order: number;
};

type GradeRow = {
  student_id: string;
  component_id: string;
  score: number;
};

type SummaryRow = {
  student_id: string;
  final_score: number | null;
  total_weight: number | null;
};

const emptyOptions: Options = {
  academicYears: [],
  semesters: [],
  subjects: [],
  classes: [],
  students: [],
};

async function readJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Terjadi kesalahan.");
  return data;
}

export function GradeManager({
  canManage,
  compact = false,
}: {
  canManage: boolean;
  compact?: boolean;
}) {
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [academicYearId, setAcademicYearId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classId, setClassId] = useState("");
  const [components, setComponents] = useState<ComponentRow[]>([]);
  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<ComponentRow | "new" | null>(null);
  const [form, setForm] = useState({ name: "", weight: "0", sort_order: "0" });

  const loadOptions = useCallback(async () => {
    const query = classId ? `?class_id=${encodeURIComponent(classId)}` : "";
    try {
      const data = await readJson<Options>(await fetch(`/api/admin/options/grades${query}`));
      setOptions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pilihan.");
    }
  }, [classId]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    if (
      academicYearId &&
      semesterId &&
      !options.semesters.some(
        (item) => item.id === semesterId && item.academic_year_id === academicYearId,
      )
    ) {
      setSemesterId("");
    }
  }, [academicYearId, options.semesters, semesterId]);

  const filtersReady = Boolean(academicYearId && semesterId && subjectId);

  const reloadData = useCallback(async () => {
    if (!filtersReady) {
      setComponents([]);
      setGrades([]);
      setSummary([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const componentQuery = new URLSearchParams({
        academic_year_id: academicYearId,
        semester_id: semesterId,
        subject_id: subjectId,
      });
      const gradeQuery = new URLSearchParams({
        academic_year_id: academicYearId,
        semester_id: semesterId,
        subject_id: subjectId,
      });
      if (classId) gradeQuery.set("class_id", classId);
      const [componentData, gradeData, summaryData] = await Promise.all([
        readJson<{ rows: ComponentRow[] }>(
          await fetch(`/api/admin/grade-components?${componentQuery}`),
        ),
        readJson<{ rows: GradeRow[] }>(await fetch(`/api/admin/grades?${gradeQuery}`)),
        readJson<{ rows: SummaryRow[] }>(
          await fetch(`/api/admin/grades?view=summary&${gradeQuery}`),
        ),
      ]);
      setComponents(componentData.rows ?? []);
      setGrades(gradeData.rows ?? []);
      setSummary(summaryData.rows ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat nilai.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, classId, filtersReady, semesterId, subjectId]);

  useEffect(() => {
    void reloadData();
  }, [reloadData, refresh]);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const row of grades) {
      if (row.component_id) next[`${row.student_id}|${row.component_id}`] = String(row.score);
    }
    setScores(next);
  }, [grades]);

  const studentRows = useMemo(() => {
    const byId = new Map(options.students.map((student) => [student.id, student]));
    if (classId) return options.students;
    const seen = new Set<string>();
    const rows: OptionRow[] = [];
    for (const grade of grades) {
      if (seen.has(grade.student_id)) continue;
      seen.add(grade.student_id);
      rows.push(byId.get(grade.student_id) ?? { id: grade.student_id, name: "Siswa" });
    }
    return rows;
  }, [classId, grades, options.students]);

  const summaryMap = useMemo(
    () => new Map(summary.map((row) => [row.student_id, row])),
    [summary],
  );

  const totalWeight = useMemo(
    () => Math.round(components.reduce((total, item) => total + Number(item.weight), 0) * 100) / 100,
    [components],
  );

  const semestersForYear = options.semesters.filter(
    (semester) => !academicYearId || semester.academic_year_id === academicYearId,
  );
  const classesForYear = options.classes.filter(
    (item) => !academicYearId || item.academic_year_id === academicYearId,
  );

  function openComponent(row: ComponentRow | "new") {
    setForm(
      row === "new"
        ? { name: "", weight: "0", sort_order: "0" }
        : {
            name: row.name,
            weight: String(row.weight),
            sort_order: String(row.sort_order),
          },
    );
    setEditing(row);
    setNotice("");
  }

  async function saveComponent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !filtersReady) return;
    setSaving(true);
    setError("");
    const id = editing === "new" ? null : editing.id;
    try {
      const response = await fetch(`/api/admin/grade-components${id ? `/${id}` : ""}`, {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academic_year_id: academicYearId,
          semester_id: semesterId,
          subject_id: subjectId,
          name: form.name,
          weight: Number(form.weight),
          sort_order: Number(form.sort_order),
        }),
      });
      await readJson(response);
      setEditing(null);
      setNotice(id ? "Komponen nilai diperbarui." : "Komponen nilai ditambahkan.");
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan komponen.");
    } finally {
      setSaving(false);
    }
  }

  async function removeComponent(row: ComponentRow) {
    if (!window.confirm(`Hapus komponen "${row.name}"? Nilai yang terkait akan kehilangan komponen.`)) {
      return;
    }
    setError("");
    try {
      await readJson(
        await fetch(`/api/admin/grade-components/${row.id}`, { method: "DELETE" }),
      );
      setNotice("Komponen nilai dihapus.");
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus komponen.");
    }
  }

  async function saveGrades() {
    if (!filtersReady) return;
    const entries = studentRows
      .map((student) => {
        const values: Record<string, number> = {};
        for (const component of components) {
          const raw = scores[`${student.id}|${component.id}`];
          if (raw !== undefined && raw.trim() !== "" && !Number.isNaN(Number(raw))) {
            values[component.id] = Number(raw);
          }
        }
        return { student_id: student.id, scores: values };
      })
      .filter((entry) => Object.keys(entry.scores).length > 0);

    if (entries.length === 0) {
      setError("Isi minimal satu nilai sebelum menyimpan.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      let saved = 0;
      for (let index = 0; index < entries.length; index += 200) {
        const chunk = entries.slice(index, index + 200);
        const data = await readJson<{ saved: number }>(
          await fetch("/api/admin/grades", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              academic_year_id: academicYearId,
              semester_id: semesterId,
              subject_id: subjectId,
              class_id: classId || null,
              entries: chunk,
            }),
          }),
        );
        saved += data.saved ?? 0;
      }
      setNotice(`${saved} nilai berhasil disimpan.`);
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan nilai.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="surface-card p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="grade-year">Tahun Ajaran</label>
            <select
              id="grade-year"
              className="input"
              value={academicYearId}
              onChange={(event) => setAcademicYearId(event.target.value)}
            >
              <option value="">— Pilih tahun —</option>
              {options.academicYears.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="grade-semester">Semester</label>
            <select
              id="grade-semester"
              className="input"
              value={semesterId}
              onChange={(event) => setSemesterId(event.target.value)}
            >
              <option value="">— Pilih semester —</option>
              {semestersForYear.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="grade-subject">Mata Pelajaran</label>
            <select
              id="grade-subject"
              className="input"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
            >
              <option value="">— Pilih mapel —</option>
              {options.subjects.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="grade-class">Kelas</label>
            <select
              id="grade-class"
              className="input"
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
            >
              <option value="">Semua kelas</option>
              {classesForYear.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">
            Pilih tahun ajaran, semester, dan mata pelajaran untuk menampilkan komponen serta nilai.
          </p>
          <button
            type="button"
            onClick={() => void reloadData()}
            className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:bg-canvas"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Segarkan
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
      {notice && !error && (
        <p className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success">{notice}</p>
      )}

      {!filtersReady ? (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada filter yang dipilih"
          description="Pilih tahun ajaran, semester, dan mata pelajaran untuk mulai mengelola nilai."
        />
      ) : (
        <>
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-ink">Komponen Nilai</h2>
                <p className="mt-1 text-xs text-muted">
                  Total bobot: <span className="font-bold text-ink">{totalWeight}%</span>
                  {totalWeight !== 100 && " · Total sebaiknya 100%."}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openComponent("new")}
                  className="btn-blue px-3 py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Komponen
                </button>
              )}
            </div>
            {loading ? (
              <p className="flex items-center gap-2 py-6 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat komponen...
              </p>
            ) : components.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Belum ada komponen nilai"
                description="Tambahkan komponen seperti Ulangan Harian atau Tugas untuk mulai menilai."
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {components.map((component) => (
                  <div
                    key={component.id}
                    className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-ink">{component.name}</span>
                    <span className="text-muted">{component.weight}%</span>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openComponent(component)}
                          className="text-navy-900 hover:underline"
                          aria-label={`Ubah ${component.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeComponent(component)}
                          className="text-danger hover:underline"
                          aria-label={`Hapus ${component.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
              <div>
                <h2 className="text-sm font-extrabold text-ink">Daftar Nilai Siswa</h2>
                <p className="mt-1 text-xs text-muted">
                  Nilai akhir dihitung otomatis dari bobot komponen yang lebih dari 0.
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => void saveGrades()}
                  disabled={saving || components.length === 0}
                  className="btn-blue px-3 py-2 text-xs disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Simpan Nilai
                </button>
              )}
            </div>
            {loading ? (
              <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat nilai...
              </p>
            ) : studentRows.length === 0 || components.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={ClipboardList}
                  title="Belum ada siswa atau komponen"
                  description="Pilih kelas yang memiliki siswa dan tambahkan komponen nilai terlebih dahulu."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                    <tr>
                      <th className={`px-4 py-3 ${compact ? "" : "px-5"}`}>Siswa</th>
                      {components.map((component) => (
                        <th key={component.id} className="px-3 py-3">
                          {component.name} <span className="text-[10px]">({component.weight}%)</span>
                        </th>
                      ))}
                      <th className="px-4 py-3">Nilai Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {studentRows.map((student) => {
                      const final = summaryMap.get(student.id);
                      return (
                        <tr key={student.id} className="hover:bg-canvas/60">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{student.full_name || student.name}</p>
                            {student.nis && <p className="text-[11px] text-muted">NIS {student.nis}</p>}
                          </td>
                          {components.map((component) => {
                            const key = `${student.id}|${component.id}`;
                            return (
                              <td key={component.id} className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step="0.01"
                                  className="input w-20 px-2 py-1.5 text-center"
                                  value={scores[key] ?? ""}
                                  disabled={!canManage}
                                  onChange={(event) =>
                                    setScores((current) => ({ ...current, [key]: event.target.value }))
                                  }
                                  aria-label={`Nilai ${student.full_name || student.name} - ${component.name}`}
                                />
                              </td>
                            );
                          })}
                          <td className="px-4 py-3">
                            <span className="font-extrabold text-navy-900">
                              {final?.final_score === null || final?.final_score === undefined
                                ? "—"
                                : Number(final.final_score).toFixed(2)}
                            </span>
                            {final?.total_weight !== null && final?.total_weight !== undefined && (
                              <p className="text-[10px] text-muted">bobot {final.total_weight}%</p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {editing && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-navy-950/60 p-4">
          <form
            onSubmit={(event) => void saveComponent(event)}
            className="surface-card w-full max-w-md p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-ink">
                  {editing === "new" ? "Tambah Komponen Nilai" : "Ubah Komponen Nilai"}
                </h3>
                <p className="mt-1 text-xs text-muted">Bobot komponen dalam persentase.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="component-name">Nama Komponen</label>
                <input
                  id="component-name"
                  className="input"
                  maxLength={80}
                  required
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="component-weight">Bobot (%)</label>
                  <input
                    id="component-weight"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    className="input"
                    required
                    value={form.weight}
                    onChange={(event) => setForm((current) => ({ ...current, weight: event.target.value }))}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="component-order">Urutan</label>
                  <input
                    id="component-order"
                    type="number"
                    step="1"
                    className="input"
                    value={form.sort_order}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, sort_order: event.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline">Batal</button>
              <button type="submit" disabled={saving} className="btn-blue disabled:opacity-60">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
