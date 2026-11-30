"use client";

import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";

export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Permintaan gagal.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="surface-card w-full max-w-md p-8">
      <h1 className="text-2xl font-extrabold text-ink">Lupa password</h1>
      <p className="mt-2 text-sm leading-7 text-muted">
        Masukkan username atau email. Permintaan reset akan dicatat dan diproses oleh administrator sekolah.
      </p>
      <div className="mt-6">
        <label className="label" htmlFor="identifier">Username atau Email</label>
        <input
          id="identifier"
          required
          className="input"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
        />
      </div>
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      {done ? (
        <div className="mt-6 rounded-xl border border-success/20 bg-success/5 p-4 text-sm leading-7 text-success">
          <MailCheck className="mb-2 h-5 w-5" />
          Permintaan reset password berhasil dicatat. Hubungi administrator sekolah untuk verifikasi identitas.
        </div>
      ) : (
        <button type="submit" disabled={loading} className="btn-blue mt-6 w-full disabled:opacity-60">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Mengirim...</> : "Kirim Permintaan"}
        </button>
      )}
      <p className="mt-6 text-center text-xs">
        <a href="/login" className="font-semibold text-brand-blue hover:underline">← Kembali ke login</a>
      </p>
    </form>
  );
}
