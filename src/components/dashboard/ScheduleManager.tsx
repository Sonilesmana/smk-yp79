"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";

type Option = { value: string; label: string };

type Options = {
  classes: Option[];
  subjects: Option[];
  teachers: Option[];
  semesters: Option[];
  academicYears: Option[];
};

type ScheduleRow = {
  id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  room: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  academic_year_id: string | null;
  semester_id: string | null;
  class_name: string;
  subject_name: string;
  teacher_name: string;
  academic_year_name: string | null;
  semester_name: string | null;
};

type FormState = {
  class_id: string;
  subject_id: string;
  teacher_id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  academic_year_id: string;
  semester_id: string;
  room: string;
};

const emptyOptions: Options = {
  classes: [],
  subjects: [],
  teachers: [],
  semesters: [],
  academicYears: [],
};

const emptyForm: FormState = {
  class_id: "",
  subject_id: "",
  teacher_id: "",
  day_of_week: "1",
  start_time: "07:00",
  end_time: "08:00",
  academic_year_id: "",
  semester_id: "",
  room: "",
};

const days = [
  { value: "1", label: "Senin" },
  { value: "2", label: "Selasa" },
  { value: "3", label: "Rabu" },
  { value: "4", label: "Kamis" },
  { value: "5", label: "Jumat" },
  { value: "6", label: "Sabtu" },
];

function dayLabel(value: number): string {
  return days.find((day) => day.value === String(value))?.label ?? `Hari ${value}`;
}

function firstDetail(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  const values = Object.values(details as Record<string, unknown>);
  return values.length ? String(values[0]) : "";
}

export function ScheduleManager({ canManage }: { canManage: boolean }) {
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<ScheduleRow | "new" | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const response = await fetch("/api/admin/options/schedules");
        const data = (await response.json()) as { options?: Options; error?: string };
        if (!response.ok) throw new Error(data.error || "Pilihan belum tersedia.");
        if (active) setOptions(data.options ?? emptyOptions);
      } catch {
        if (active) setNotice("Pilihan kelas, mapel, guru, dan semester belum tersedia.");
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (classFilter) params.set("class_id", classFilter);
      if (teacherFilter) params.set("teacher_id", teacherFilter);
      if (dayFilter) params.set("day_of_week", dayFilter);
      if (semesterFilter) params.set("semester_id", semesterFilter);
      const response = await fetch(`/api/admin/schedules?${params.toString()}`);
      const data = (await response.json()) as { rows?: ScheduleRow[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal memuat jadwal.");
      setRows(data.rows ?? []);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Gagal memuat jadwal.");
    } finally {
      setLoading(false);
    }
  }, [query, classFilter, teacherFilter, dayFilter, semesterFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  function openForm(row: ScheduleRow | "new") {
    setNotice("");
    setError("");
    if (row === "new") {
      setForm(emptyForm);
    } else {
      setForm({
        class_id: row.class_id,
        subject_id: row.subject_id,
        teacher_id: row.teacher_id,
        day_of_week: String(row.day_of_week),
        start_time: row.start_time,
        end_time: row.end_time,
        academic_year_id: row.academic_year_id ?? "",
        semester_id: row.semester_id ?? "",
        room: row.room ?? "",
      });
    }
    setEditing(row);
  }

  function setField(key: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    if (!form.class_id || !form.subject_id || !form.teacher_id) {
      setError("Kelas, mata pelajaran, dan guru wajib dipilih.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const isNew = editing === "new";
    try {
      const response = await fetch(
        isNew ? "/api/admin/schedules" : `/api/admin/schedules/${(editing as ScheduleRow).id}`,
        {
          method: isNew ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            class_id: form.class_id,
            subject_id: form.subject_id,
            teacher_id: form.teacher_id,
            day_of_week: Number(form.day_of_week),
            start_time: form.start_time,
            end_time: form.end_time,
            academic_year_id: form.academic_year_id || null,
            semester_id: form.semester_id || null,
            room: form.room || null,
          }),
        },
      );
      const data = (await response.json()) as { error?: string; details?: unknown };
      if (!response.ok) {
        throw new Error(firstDetail(data.details) || data.error || "Gagal menyimpan jadwal.");
      }
      setEditing(null);
      setNotice(isNew ? "Jadwal berhasil ditambahkan." : "Jadwal berhasil diperbarui.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan jadwal.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: ScheduleRow) {
    if (!window.confirm(`Hapus jadwal ${row.subject_name} di kelas ${row.class_name}?`)) return;
    setBusyId(row.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/schedules/${row.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal menghapus jadwal.");
      setNotice("Jadwal berhasil dihapus.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus jadwal.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-4">
      <section className="surface-card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-5 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input py-2.5 pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kelas, mapel, guru, atau ruang..."
              aria-label="Cari jadwal"
            />
          </div>
          <select
            className="input py-2.5"
            value={classFilter}
            onChange={(event) => setClassFilter(event.target.value)}
            aria-label="Filter kelas"
          >
            <option value="">Semua kelas</option>
            {options.classes.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <select
            className="input py-2.5"
            value={teacherFilter}
            onChange={(event) => setTeacherFilter(event.target.value)}
            aria-label="Filter guru"
          >
            <option value="">Semua guru</option>
            {options.teachers.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3 lg:col-span-5 lg:grid-cols-4">
            <select
              className="input py-2.5"
              value={dayFilter}
              onChange={(event) => setDayFilter(event.target.value)}
              aria-label="Filter hari"
            >
              <option value="">Semua hari</option>
              {days.map((day) => (
                <option key={day.value} value={day.value}>{day.label}</option>
              ))}
            </select>
            <select
              className="input py-2.5"
              value={semesterFilter}
              onChange={(event) => setSemesterFilter(event.target.value)}
              aria-label="Filter semester"
            >
              <option value="">Semua semester</option>
              {options.semesters.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void load()}
              className="btn-outline py-2.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Segarkan
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => openForm("new")}
                className="btn-blue py-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah Jadwal
              </button>
            )}
          </div>
        </div>

        {error && (
          <p className="border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{error}</p>
        )}
        {notice && !error && (
          <p className="border-b border-success/20 bg-success/5 px-5 py-3 text-sm text-success">{notice}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Hari</th>
                <th className="px-5 py-3">Jam</th>
                <th className="px-5 py-3">Kelas</th>
                <th className="px-5 py-3">Mata Pelajaran</th>
                <th className="px-5 py-3">Guru</th>
                <th className="px-5 py-3">Ruang</th>
                <th className="px-5 py-3">Semester</th>
                {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td className="px-5 py-10 text-center text-muted" colSpan={canManage ? 8 : 7}>
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-center text-muted" colSpan={canManage ? 8 : 7}>
                    Belum ada jadwal yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3 font-semibold text-ink">{dayLabel(row.day_of_week)}</td>
                    <td className="px-5 py-3 text-muted">{row.start_time}–{row.end_time}</td>
                    <td className="px-5 py-3 text-ink">{row.class_name}</td>
                    <td className="px-5 py-3 text-muted">{row.subject_name}</td>
                    <td className="px-5 py-3 text-muted">{row.teacher_name}</td>
                    <td className="px-5 py-3 text-muted">{row.room || "—"}</td>
                    <td className="px-5 py-3 text-muted">{row.semester_name || "—"}</td>
                    {canManage && (
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openForm(row)}
                            className="grid h-8 w-8 place-items-center rounded-lg text-navy-900 hover:bg-navy-50"
                            title="Ubah jadwal"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(row)}
                            disabled={busyId === row.id}
                            className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
                            title="Hapus jadwal"
                          >
                            {busyId === row.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-3 text-xs text-muted">
          Menampilkan maksimal 200 jadwal. Jadwal yang bertabrakan untuk kelas atau guru yang sama ditolak.
        </p>
      </section>

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <form
            onSubmit={(event) => void save(event)}
            className="surface-card my-4 w-full max-w-2xl p-6 shadow-lift"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {editing === "new" ? "Tambah Jadwal" : "Ubah Jadwal"}
                </h2>
                <p className="mt-1 text-xs text-muted">Field bertanda * wajib diisi.</p>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="schedule-class">Kelas *</label>
                <select
                  id="schedule-class"
                  className="input"
                  value={form.class_id}
                  onChange={(event) => setField("class_id", event.target.value)}
                >
                  <option value="">— Pilih kelas —</option>
                  {options.classes.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="schedule-subject">Mata Pelajaran *</label>
                <select
                  id="schedule-subject"
                  className="input"
                  value={form.subject_id}
                  onChange={(event) => setField("subject_id", event.target.value)}
                >
                  <option value="">— Pilih mapel —</option>
                  {options.subjects.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="schedule-teacher">Guru *</label>
                <select
                  id="schedule-teacher"
                  className="input"
                  value={form.teacher_id}
                  onChange={(event) => setField("teacher_id", event.target.value)}
                >
                  <option value="">— Pilih guru —</option>
                  {options.teachers.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="schedule-day">Hari *</label>
                <select
                  id="schedule-day"
                  className="input"
                  value={form.day_of_week}
                  onChange={(event) => setField("day_of_week", event.target.value)}
                >
                  {days.map((day) => (
                    <option key={day.value} value={day.value}>{day.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="schedule-start">Jam Mulai *</label>
                <input
                  id="schedule-start"
                  type="time"
                  className="input"
                  value={form.start_time}
                  onChange={(event) => setField("start_time", event.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="schedule-end">Jam Selesai *</label>
                <input
                  id="schedule-end"
                  type="time"
                  className="input"
                  value={form.end_time}
                  onChange={(event) => setField("end_time", event.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="schedule-year">Tahun Ajaran</label>
                <select
                  id="schedule-year"
                  className="input"
                  value={form.academic_year_id}
                  onChange={(event) => setField("academic_year_id", event.target.value)}
                >
                  <option value="">— Tidak ditentukan —</option>
                  {options.academicYears.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="schedule-semester">Semester</label>
                <select
                  id="schedule-semester"
                  className="input"
                  value={form.semester_id}
                  onChange={(event) => setField("semester_id", event.target.value)}
                >
                  <option value="">— Tidak ditentukan —</option>
                  {options.semesters.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="schedule-room">Ruang</label>
                <input
                  id="schedule-room"
                  className="input"
                  value={form.room}
                  onChange={(event) => setField("room", event.target.value)}
                  placeholder="Contoh: R. 101"
                  maxLength={80}
                />
              </div>
            </div>

            {error && <p className="mt-4 text-sm font-semibold text-danger">{error}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline">
                Batal
              </button>
              <button type="submit" disabled={saving} className="btn-blue disabled:opacity-60">
                {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
