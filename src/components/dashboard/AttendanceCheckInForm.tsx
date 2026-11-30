"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Loader2 } from "lucide-react";

type CheckInResult = {
  ok: boolean;
  studentName: string;
  status: "present" | "late";
  session: {
    id: string;
    code: string;
    session_date: string;
    start_time: string;
    class_name: string | null;
    subject_name: string | null;
  };
};

const statusLabels: Record<string, string> = {
  present: "Hadir",
  late: "Terlambat",
};

export function AttendanceCheckInForm() {
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/attendance/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, token }),
      });
      const data = (await response.json()) as CheckInResult & { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal mencatat presensi.");
      setResult(data);
      setCode("");
      setToken("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat presensi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <section className="surface-card p-6">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-blue/10 text-brand-blue">
            <ClipboardCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-ink">Input manual kode sesi dan token QR</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Masukkan kode sesi yang dibagikan guru dan token QR siswa. Tidak ada kamera atau
              pemindai yang digunakan pada halaman ini.
            </p>
          </div>
        </div>

        <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          <div>
            <label className="label" htmlFor="checkin-code">Kode Sesi</label>
            <input
              id="checkin-code"
              className="input font-mono uppercase tracking-widest"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="KODESESI"
              minLength={6}
              maxLength={32}
              autoComplete="off"
              required
            />
            <p className="mt-1.5 text-[11px] text-muted">Kode sesi terdiri dari 6–32 huruf atau angka.</p>
          </div>
          <div>
            <label className="label" htmlFor="checkin-token">Token QR Siswa</label>
            <input
              id="checkin-token"
              className="input font-mono text-xs"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              autoComplete="off"
              required
            />
            <p className="mt-1.5 text-[11px] text-muted">
              Token unik siswa dapat dilihat pada kartu QR di modul data siswa.
            </p>
          </div>

          {error && (
            <p className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn-blue justify-center disabled:opacity-60">
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Memproses...</> : "Catat Presensi"}
          </button>
        </form>
      </section>

      <section className="surface-card p-6">
        <h2 className="text-base font-bold text-ink">Hasil Presensi</h2>
        {!result ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-12 text-center">
            <ClipboardCheck className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-3 text-sm text-muted">
              Hasil pencatatan akan tampil di sini setelah presensi dikirim.
            </p>
          </div>
        ) : (
          <div className="mt-5">
            <div className="flex items-start gap-3 rounded-xl border border-success/20 bg-success/5 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div>
                <p className="text-sm font-bold text-ink">{result.studentName}</p>
                <p className="mt-1 text-xs text-muted">
                  Tercatat sebagai <strong className="text-ink">{statusLabels[result.status] ?? result.status}</strong>
                </p>
              </div>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Kode sesi</dt>
                <dd className="font-mono text-xs font-bold text-ink">{result.session.code}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Kelas</dt>
                <dd className="text-right font-semibold text-ink">{result.session.class_name || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Mata pelajaran</dt>
                <dd className="text-right font-semibold text-ink">{result.session.subject_name || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Waktu</dt>
                <dd className="text-right font-semibold text-ink">
                  {result.session.session_date} · {result.session.start_time}
                </dd>
              </div>
            </dl>
            <p className="mt-5 text-xs text-muted">
              Presensi yang sudah tercatat tidak akan diturunkan dari Hadir menjadi Terlambat.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
