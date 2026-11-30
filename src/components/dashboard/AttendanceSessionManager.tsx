"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

type Option = { value: string; label: string };

type SessionRow = {
  id: string;
  code: string;
  class_id: string | null;
  subject_id: string | null;
  session_date: string;
  start_time: string;
  expires_at: string | null;
  mode: "scan_card" | "session_qr";
  status: "open" | "closed" | "expired";
  record_count: number;
  class_name: string | null;
  subject_name: string | null;
  teacher_name: string | null;
  created_by_name: string | null;
};

type FormState = {
  class_id: string;
  subject_id: string;
  teacher_id: string;
  session_date: string;
  start_time: string;
  duration_minutes: string;
  mode: "scan_card" | "session_qr";
};

const today = new Date().toISOString().slice(0, 10);

const emptyForm: FormState = {
  class_id: "",
  subject_id: "",
  teacher_id: "",
  session_date: today,
  start_time: "07:00",
  duration_minutes: "60",
  mode: "session_qr",
};

const statusLabels: Record<string, string> = {
  open: "Terbuka",
  closed: "Ditutup",
  expired: "Kedaluwarsa",
};

function firstDetail(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  const values = Object.values(details as Record<string, unknown>);
  return values.length ? String(values[0]) : "";
}

function formatExpires(value: string | null): string {
  if (!value) return "—";
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("id-ID");
}

export function AttendanceSessionManager({
  options,
  canManage,
}: {
  options: { classes: Option[]; subjects: Option[]; teachers: Option[] };
  canManage: boolean;
}) {
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (classFilter) params.set("class_id", classFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      const response = await fetch(`/api/attendance/sessions?${params.toString()}`);
      const data = (await response.json()) as { rows?: SessionRow[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal memuat sesi.");
      setRows(data.rows ?? []);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Gagal memuat sesi.");
    } finally {
      setLoading(false);
    }
  }, [classFilter, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    void load();
  }, [load]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.class_id || !form.subject_id || !form.session_date || !form.start_time) {
      setError("Kelas, mata pelajaran, tanggal, dan jam mulai wajib diisi.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/attendance/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: form.class_id,
          subject_id: form.subject_id,
          teacher_id: form.teacher_id || null,
          session_date: form.session_date,
          start_time: form.start_time,
          duration_minutes: Number(form.duration_minutes),
          mode: form.mode,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        details?: unknown;
        code?: string;
      };
      if (!response.ok) {
        throw new Error(firstDetail(data.details) || data.error || "Gagal membuat sesi.");
      }
      setCreating(false);
      setForm(emptyForm);
      setNotice(`Sesi berhasil dibuat. Kode sesi: ${data.code ?? ""}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat sesi.");
    } finally {
      setSaving(false);
    }
  }

  async function patchSession(row: SessionRow, payload: Record<string, unknown>, label: string) {
    setBusyId(row.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/attendance/sessions/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || `Gagal ${label}.`);
      setNotice(`Sesi ${row.code} berhasil ${label}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Gagal ${label}.`);
    } finally {
      setBusyId("");
    }
  }

  async function remove(row: SessionRow) {
    if (!window.confirm(`Hapus sesi ${row.code}?`)) return;
    setBusyId(row.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/attendance/sessions/${row.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal menghapus sesi.");
      setNotice(`Sesi ${row.code} berhasil dihapus.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus sesi.");
    } finally {
      setBusyId("");
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice(`Kode ${code} disalin ke clipboard.`);
    } catch {
      setNotice(`Kode sesi: ${code}`);
    }
  }

  return (
    <div className="space-y-4">
      <section className="surface-card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-5 lg:grid-cols-5">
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
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter status"
          >
            <option value="">Semua status</option>
            <option value="open">Terbuka</option>
            <option value="closed">Ditutup</option>
            <option value="expired">Kedaluwarsa</option>
          </select>
          <input
            type="date"
            className="input py-2.5"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            aria-label="Tanggal mulai"
          />
          <input
            type="date"
            className="input py-2.5"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            aria-label="Tanggal akhir"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void load()} className="btn-outline py-2.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Segarkan
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm);
                  setError("");
                  setNotice("");
                  setCreating(true);
                }}
                className="btn-blue py-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Buat Sesi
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
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Kode</th>
                <th className="px-5 py-3">Kelas &amp; Mapel</th>
                <th className="px-5 py-3">Waktu</th>
                <th className="px-5 py-3">Berlaku Hingga</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Rekap</th>
                {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td className="px-5 py-10 text-center text-muted" colSpan={canManage ? 7 : 6}>
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-center text-muted" colSpan={canManage ? 7 : 6}>
                    Belum ada sesi yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold tracking-wide text-navy-900">
                          {row.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyCode(row.code)}
                          className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-navy-50"
                          title="Salin kode sesi"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-muted">
                        {row.mode === "scan_card" ? "Kartu" : "QR Sesi"}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{row.class_name || "Kelas tidak diketahui"}</p>
                      <p className="text-xs text-muted">{row.subject_name || "Mapel tidak diketahui"}</p>
                    </td>
                    <td className="px-5 py-3 text-muted">
                      <p>{row.session_date}</p>
                      <p className="text-xs">Mulai {row.start_time}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">{formatExpires(row.expires_at)}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          row.status === "open"
                            ? "bg-success/10 text-success"
                            : row.status === "closed"
                              ? "bg-navy-50 text-navy-900"
                              : "bg-warning/10 text-warning"
                        }`}
                      >
                        {statusLabels[row.status] ?? row.status}
                      </span>
                      <p className="mt-1 text-[11px] text-muted">{Number(row.record_count)} catatan</p>
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/dashboard/attendance/sesi/${row.id}/records`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue hover:underline"
                      >
                        <ClipboardList className="h-3.5 w-3.5" /> Lihat Rekap
                      </Link>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {row.status === "open" && (
                            <button
                              type="button"
                              onClick={() => void patchSession(row, { status: "closed" }, "ditutup")}
                              disabled={busyId === row.id}
                              className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-bold text-ink hover:bg-canvas disabled:opacity-50"
                            >
                              Tutup
                            </button>
                          )}
                          {row.status !== "closed" && (
                            <button
                              type="button"
                              onClick={() => void patchSession(row, { extend_minutes: 15 }, "diperpanjang 15 menit")}
                              disabled={busyId === row.id}
                              className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-bold text-ink hover:bg-canvas disabled:opacity-50"
                            >
                              +15 Menit
                            </button>
                          )}
                          {Number(row.record_count) === 0 && (
                            <button
                              type="button"
                              onClick={() => void remove(row)}
                              disabled={busyId === row.id}
                              className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
                              title="Hapus sesi"
                            >
                              {busyId === row.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          )}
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
          Kode sesi dibagikan kepada siswa. Presensi dicatat melalui input manual kode sesi dan token QR.
        </p>
      </section>

      {creating && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <form
            onSubmit={(event) => void create(event)}
            className="surface-card my-4 w-full max-w-xl p-6 shadow-lift"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Buat Sesi Absensi</h2>
                <p className="mt-1 text-xs text-muted">
                  Masa berlaku dihitung dari waktu pembuatan sesi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="session-class">Kelas *</label>
                <select
                  id="session-class"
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
                <label className="label" htmlFor="session-subject">Mata Pelajaran *</label>
                <select
                  id="session-subject"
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
                <label className="label" htmlFor="session-teacher">Guru</label>
                <select
                  id="session-teacher"
                  className="input"
                  value={form.teacher_id}
                  onChange={(event) => setField("teacher_id", event.target.value)}
                >
                  <option value="">Otomatis (jika akun terhubung)</option>
                  {options.teachers.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="session-mode">Mode</label>
                <select
                  id="session-mode"
                  className="input"
                  value={form.mode}
                  onChange={(event) => setField("mode", event.target.value as FormState["mode"])}
                >
                  <option value="session_qr">QR Sesi</option>
                  <option value="scan_card">Kartu Siswa</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="session-date">Tanggal *</label>
                <input
                  id="session-date"
                  type="date"
                  className="input"
                  value={form.session_date}
                  onChange={(event) => setField("session_date", event.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="session-start">Jam Mulai *</label>
                <input
                  id="session-start"
                  type="time"
                  className="input"
                  value={form.start_time}
                  onChange={(event) => setField("start_time", event.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="session-duration">Durasi (menit) *</label>
                <input
                  id="session-duration"
                  type="number"
                  min={5}
                  max={240}
                  className="input"
                  value={form.duration_minutes}
                  onChange={(event) => setField("duration_minutes", event.target.value)}
                />
              </div>
            </div>

            {error && <p className="mt-4 text-sm font-semibold text-danger">{error}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setCreating(false)} className="btn-outline">
                Batal
              </button>
              <button type="submit" disabled={saving} className="btn-blue disabled:opacity-60">
                {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Membuat...</> : "Buat Sesi"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
