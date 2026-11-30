"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Save } from "lucide-react";

type Option = { value: string; label: string };

type RecordRow = {
  id: string;
  student_id: string;
  student_name: string;
  nis: string | null;
  status: "present" | "late" | "sick" | "permit" | "absent";
  scanned_at: string;
  source: string;
  correction_reason: string | null;
  corrected_by_name: string | null;
};

const statusLabels: Record<string, string> = {
  present: "Hadir",
  late: "Terlambat",
  sick: "Sakit",
  permit: "Izin",
  absent: "Alpa",
};

const statusOptions = [
  { value: "present", label: "Hadir" },
  { value: "late", label: "Terlambat" },
  { value: "sick", label: "Sakit" },
  { value: "permit", label: "Izin" },
  { value: "absent", label: "Alpa" },
];

function firstDetail(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  const values = Object.values(details as Record<string, unknown>);
  return values.length ? String(values[0]) : "";
}

function formatTime(value: string): string {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("id-ID");
}

export function AttendanceRecordsTable({
  sessionId,
  canManage,
  studentOptions,
}: {
  sessionId: string;
  canManage: boolean;
  studentOptions: Option[];
}) {
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [studentId, setStudentId] = useState("");
  const [status, setStatus] = useState("present");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/attendance/sessions/${sessionId}/records`);
      const data = (await response.json()) as { rows?: RecordRow[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal memuat rekap presensi.");
      setRows(data.rows ?? []);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Gagal memuat rekap presensi.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function correct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!studentId) {
      setError("Pilih siswa yang akan dikoreksi.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/attendance/sessions/${sessionId}/records`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId, status, reason }),
      });
      const data = (await response.json()) as { error?: string; details?: unknown };
      if (!response.ok) {
        throw new Error(firstDetail(data.details) || data.error || "Gagal menyimpan koreksi.");
      }
      setStudentId("");
      setStatus("present");
      setReason("");
      setNotice("Koreksi presensi berhasil disimpan.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan koreksi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <section className="surface-card p-5">
          <h2 className="text-sm font-bold text-ink">Koreksi Manual</h2>
          <p className="mt-1 text-xs text-muted">
            Perubahan tercatat di audit log dengan sumber koreksi manual.
          </p>
          {studentOptions.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
              Pilihan siswa belum tersedia.
            </p>
          ) : (
            <form
              onSubmit={(event) => void correct(event)}
              className="mt-4 grid gap-3 md:grid-cols-[2fr_1fr_2fr_auto] md:items-end"
            >
              <div>
                <label className="label" htmlFor="record-student">Siswa</label>
                <select
                  id="record-student"
                  className="input py-2.5"
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                >
                  <option value="">— Pilih siswa —</option>
                  {studentOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="record-status">Status</label>
                <select
                  id="record-status"
                  className="input py-2.5"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="record-reason">Alasan (opsional)</label>
                <input
                  id="record-reason"
                  className="input py-2.5"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Contoh: surat izin orang tua"
                  maxLength={255}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="btn-blue py-2.5 text-xs disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Simpan
              </button>
            </form>
          )}
        </section>
      )}

      <section className="surface-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line p-5">
          <h2 className="text-sm font-bold text-ink">Daftar Presensi</h2>
          <button type="button" onClick={() => void load()} className="btn-outline py-2 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Segarkan
          </button>
        </div>

        {error && (
          <p className="border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{error}</p>
        )}
        {notice && !error && (
          <p className="border-b border-success/20 bg-success/5 px-5 py-3 text-sm text-success">{notice}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Siswa</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Waktu Tercatat</th>
                <th className="px-5 py-3">Sumber</th>
                <th className="px-5 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td className="px-5 py-10 text-center text-muted" colSpan={5}>
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-center text-muted" colSpan={5}>
                    Belum ada catatan presensi pada sesi ini.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{row.student_name}</p>
                      <p className="text-xs text-muted">{row.nis || "—"}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          row.status === "present"
                            ? "bg-success/10 text-success"
                            : row.status === "late"
                              ? "bg-warning/10 text-warning"
                              : "bg-navy-50 text-navy-900"
                        }`}
                      >
                        {statusLabels[row.status] ?? row.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">{formatTime(row.scanned_at)}</td>
                    <td className="px-5 py-3 text-xs text-muted">
                      {row.source === "manual" ? "Koreksi manual" : "Input sesi"}
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">
                      {row.correction_reason || "—"}
                      {row.corrected_by_name && (
                        <span className="mt-1 block text-[11px]">Oleh {row.corrected_by_name}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-3 text-xs text-muted">
          Menampilkan maksimal 500 catatan presensi.
        </p>
      </section>
    </div>
  );
}
