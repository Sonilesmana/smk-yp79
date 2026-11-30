"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";

export function ChangePasswordForm({ initialNotice = false }: { initialNotice?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setState("error");
      setMessage("Konfirmasi password tidak cocok.");
      return;
    }
    setState("loading");
    setMessage("");
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal mengubah password.");
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setState("success");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="surface-card max-w-xl p-6">
      <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
        <KeyRound className="h-4 w-4 text-brand-blue" /> Ubah Password
      </h2>
      {initialNotice && (
        <p className="mt-3 rounded-xl border border-warning/20 bg-warning/5 px-4 py-3 text-sm text-warning">
          Anda masih menggunakan password awal. Segera ganti sebelum menggunakan akun ini.
        </p>
      )}
      <div className="mt-5 space-y-4">
        <div>
          <label className="label" htmlFor="current-password">Password Saat Ini</label>
          <input id="current-password" type="password" required className="input" value={form.currentPassword} onChange={(e) => set("currentPassword", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="new-password">Password Baru</label>
          <input id="new-password" type="password" required minLength={8} className="input" value={form.newPassword} onChange={(e) => set("newPassword", e.target.value)} />
          <p className="mt-1 text-[11px] text-muted">Minimal 8 karakter, gunakan kombinasi huruf, angka, dan simbol.</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm-password">Ulangi Password Baru</label>
          <input id="confirm-password" type="password" required minLength={8} className="input" value={form.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} />
        </div>
      </div>
      {state === "error" && <p className="mt-4 text-sm text-danger">{message}</p>}
      {state === "success" && <p className="mt-4 text-sm font-semibold text-success">Password berhasil diubah.</p>}
      <button type="submit" disabled={state === "loading"} className="btn-blue mt-6 disabled:opacity-60">
        {state === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan Password Baru"}
      </button>
    </form>
  );
}
