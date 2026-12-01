"use client";

import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";

export function CreateUserForm({ roles }: { roles: { value: string; label: string }[] }) {
  const [form, setForm] = useState({
    username: "",
    email: "",
    full_name: "",
    role: "guru",
    additional_roles: [] as string[],
    password: "",
  });
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal membuat akun.");
      setForm({ username: "", email: "", full_name: "", role: "guru", additional_roles: [], password: "" });
      setState("success");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="surface-card p-6">
      <h2 className="text-sm font-bold text-ink">Tambah Akun Baru</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="u-name">Nama Lengkap</label>
          <input id="u-name" required className="input" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="u-username">Username</label>
          <input id="u-username" required className="input" value={form.username} onChange={(e) => set("username", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="u-email">Email</label>
          <input id="u-email" type="email" required className="input" value={form.email} onChange={(e) => set("email", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="u-role">Peran</label>
          <select id="u-role" className="input" value={form.role} onChange={(e) => set("role", e.target.value)}>
            {roles.map((role) => (
              <option key={role.value} value={role.value}>{role.label}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <span className="label">Peran Tambahan (opsional, multi-role)</span>
          <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-line bg-canvas p-3">
            {roles
              .filter((role) => role.value !== form.role)
              .map((role) => (
                <label key={role.value} className="flex items-center gap-1.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={form.additional_roles.includes(role.value)}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        additional_roles: event.target.checked
                          ? [...current.additional_roles, role.value]
                          : current.additional_roles.filter((item) => item !== role.value),
                      }))
                    }
                  />
                  {role.label}
                </label>
              ))}
          </div>
          <p className="mt-1 text-[11px] text-muted">Permission dari semua peran yang dipilih akan digabung.</p>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="u-password">Password Awal</label>
          <input id="u-password" type="password" required minLength={8} className="input" value={form.password} onChange={(e) => set("password", e.target.value)} />
          <p className="mt-1 text-[11px] text-muted">Minimal 8 karakter. Pengguna diwajibkan mengubah password saat login pertama.</p>
        </div>
      </div>
      {state === "error" && <p className="mt-4 text-sm text-danger">{message}</p>}
      <button type="submit" disabled={state === "loading"} className="btn-blue mt-5 disabled:opacity-60">
        {state === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : <><UserPlus className="h-4 w-4" /> Buat Akun</>}
      </button>
    </form>
  );
}
