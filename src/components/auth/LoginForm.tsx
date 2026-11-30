"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Loader2, LockKeyhole, UserRound } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await response.json()) as { redirect?: string; error?: string };
      if (!response.ok || !data.redirect) {
        throw new Error(data.error || "Login gagal.");
      }
      router.push(data.redirect);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-md">
      <div className="mb-8">
        <span className="inline-flex items-center gap-2 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-900">
          <LockKeyhole className="h-3.5 w-3.5" /> Portal Sekolah
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-ink">Selamat datang kembali</h1>
        <p className="mt-2 text-sm leading-7 text-muted">
          Masuk menggunakan akun yang telah diberikan sekolah.
        </p>
      </div>

      <div className="space-y-5">
        <div>
          <label className="label" htmlFor="identifier">Username atau Email</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="identifier"
              required
              autoComplete="username"
              className="input pl-10"
              placeholder="username@sekolah"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-sm font-semibold text-ink" htmlFor="password">Password</label>
            <Link href="/lupa-password" className="text-xs font-semibold text-brand-blue hover:underline">
              Lupa password?
            </Link>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="password"
              required
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="input pl-10 pr-12"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted hover:text-ink"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-blue mt-7 w-full disabled:opacity-60">
        {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Memeriksa...</> : "Masuk"}
      </button>

      <p className="mt-6 text-center text-xs text-muted">
        <Link href="/" className="font-semibold text-brand-blue hover:underline">
          ← Kembali ke website sekolah
        </Link>
      </p>
    </form>
  );
}
