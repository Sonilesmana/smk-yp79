"use client";

import { useState } from "react";
import { DatabaseZap, Loader2 } from "lucide-react";

type Result = { roles: number; permissions: number; rolePermissions: number; userRoles: number };

export function MigrationButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function run() {
    if (!window.confirm("Jalankan migrasi sistem? Operasi ini aman diulang dan hanya menambah tabel/permission yang belum ada.")) {
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/admin/migrate", { method: "POST" });
      const data = (await response.json()) as Result & { error?: string };
      if (!response.ok) throw new Error(data.error || "Migrasi gagal.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Migrasi gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="surface-card p-6">
      <h2 className="text-sm font-extrabold text-ink">Migrasi sistem</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Jalankan setelah deployment ke produksi untuk menyiapkan tabel multi-role dan Pusat Koordinasi. Proses ini
        idempoten: tabel, role, dan permission yang sudah ada tidak akan diubah.
      </p>
      <button type="button" onClick={() => void run()} disabled={busy} className="btn-primary mt-4 py-2.5 text-xs disabled:opacity-50">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DatabaseZap className="h-3.5 w-3.5" />}
        Jalankan migrasi
      </button>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      {result && (
        <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          Migrasi berhasil · {result.roles} role · {result.permissions} permission · {result.userRoles} peran pengguna bawaan
        </div>
      )}
    </div>
  );
}
