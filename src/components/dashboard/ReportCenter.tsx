"use client";

import { useState } from "react";
import { BarChart3, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export type ReportType = "students" | "teachers" | "attendance" | "grades" | "ppdb";

export type ReportSummary = {
  students: number;
  teachers: number;
  classes: number;
  subjects: number;
  attendance: { total: number; hadir: number; percentage: number };
  ppdb: { status: string; label: string; total: number }[];
  gradeAverage: number;
  lowAttendance: {
    id: string;
    full_name: string;
    class_name: string | null;
    total: number;
    hadir: number;
    percentage: number;
  }[];
  auditLogs: {
    id: string;
    action: string;
    module: string;
    detail: string | null;
    user_name: string | null;
    created_at: string;
  }[];
};

const reportOptions: { value: ReportType; label: string }[] = [
  { value: "students", label: "Data Siswa" },
  { value: "teachers", label: "Data Guru" },
  { value: "attendance", label: "Data Kehadiran" },
  { value: "grades", label: "Data Nilai" },
  { value: "ppdb", label: "Data PPDB" },
];

export function ReportCenter({
  summary,
  canExport,
}: {
  summary: ReportSummary;
  canExport: boolean;
}) {
  const [type, setType] = useState<ReportType>("students");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function download(format: "excel" | "pdf") {
    setBusy(format);
    setError("");
    try {
      const response = await fetch(`/api/reports/export?type=${type}&format=${format}`);
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error || "Gagal menyiapkan laporan.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `laporan-${type}-${new Date().toISOString().slice(0, 10)}.${format === "excel" ? "xlsx" : "pdf"}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(null);
    }
  }

  const ppdbMax = Math.max(1, ...summary.ppdb.map((item) => Number(item.total) || 0));
  const attendanceTotal = Number(summary.attendance.total) || 0;
  const attendanceHadir = Number(summary.attendance.hadir) || 0;
  const attendanceLain = Math.max(0, attendanceTotal - attendanceHadir);
  const attendanceWidth = (value: number) =>
    attendanceTotal > 0 ? `${Math.min(100, (value / attendanceTotal) * 100)}%` : "0%";

  return (
    <div className="space-y-6">
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Download className="h-4 w-4 text-navy-900" />
          <h2 className="text-sm font-bold text-ink">Pusat Laporan</h2>
        </div>
        <p className="mt-1 text-xs text-muted">
          Ekspor menampilkan data mentah dari tabel terkait, maksimal 10.000 baris. Tidak ada analisis tambahan di berkas.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(200px,1fr)_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="jenis-laporan">Jenis Laporan</label>
            <select id="jenis-laporan" className="input" value={type} onChange={(event) => setType(event.target.value as ReportType)}>
              {reportOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          {canExport ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => download("excel")}
                disabled={busy !== null}
                className="btn-blue disabled:opacity-60"
              >
                {busy === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                Excel
              </button>
              <button
                type="button"
                onClick={() => download("pdf")}
                disabled={busy !== null}
                className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-muted transition hover:border-danger/40 hover:text-danger disabled:opacity-60"
              >
                {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                PDF
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted">Akun Anda dapat melihat laporan tetapi tidak memiliki izin ekspor.</p>
          )}
        </div>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card p-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-navy-900" />
            <h2 className="text-sm font-bold text-ink">PPDB Berdasarkan Status</h2>
          </div>
          <div className="mt-5 space-y-3">
            {summary.ppdb.map((item) => (
              <div key={item.status}>
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-muted">
                  <span>{item.label}</span>
                  <span>{item.total}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-navy-600"
                    style={{ width: `${Math.min(100, (Number(item.total) / ppdbMax) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card p-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-navy-900" />
            <h2 className="text-sm font-bold text-ink">Ringkasan Kehadiran 30 Hari</h2>
          </div>
          <p className="mt-2 text-xs text-muted">
            Hadir/terlambat: <strong className="text-ink">{summary.attendance.percentage}%</strong> dari {attendanceTotal} catatan.
          </p>
          <div className="mt-5 space-y-4">
            {[
              { label: "Hadir & terlambat", value: attendanceHadir, className: "bg-success" },
              { label: "Sakit, izin, atau alfa", value: attendanceLain, className: "bg-warning" },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-muted">
                  <span>{item.label}</span>
                  <span>{item.value}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-canvas">
                  <div className={`h-full rounded-full ${item.className}`} style={{ width: attendanceWidth(item.value) }} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[11px] leading-5 text-muted">
            Persentase dihitung dari seluruh catatan absensi 30 hari terakhir dengan status hadir atau terlambat sebagai hadir.
          </p>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card p-6">
          <h2 className="text-sm font-bold text-ink">Siswa dengan Kehadiran Terendah</h2>
          {summary.lowAttendance.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                  <tr>
                    {["Siswa", "Kelas", "Hadir", "Persentase"].map((head) => (
                      <th key={head} className="px-3 py-2">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {summary.lowAttendance.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-semibold text-ink">{item.full_name}</td>
                      <td className="px-3 py-2 text-muted">{item.class_name || "—"}</td>
                      <td className="px-3 py-2 text-muted">{item.hadir}/{item.total}</td>
                      <td className="px-3 py-2 font-bold text-danger">{item.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState title="Belum ada catatan kehadiran" description="Data kehadiran 30 hari terakhir belum tersedia." />
            </div>
          )}
        </section>

        <section className="surface-card p-6">
          <h2 className="text-sm font-bold text-ink">Aktivitas Terbaru</h2>
          {summary.auditLogs.length > 0 ? (
            <ul className="mt-4 divide-y divide-line">
              {summary.auditLogs.map((log) => (
                <li key={log.id} className="py-3">
                  <p className="text-xs font-bold text-ink">{log.action.replace(/_/g, " ")} · {log.module}</p>
                  <p className="mt-1 text-xs text-muted">{log.detail || "—"}</p>
                  <p className="mt-1 text-[11px] text-muted">{log.user_name || "Sistem"} · {formatDate(log.created_at)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState title="Belum ada aktivitas" description="Catatan aktivitas akan muncul setelah ada perubahan data." />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
