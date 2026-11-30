"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Send } from "lucide-react";

type TargetMode = "role" | "user";

type Recipient = {
  id: string;
  full_name: string;
  username: string;
  role: string;
};

export function SendNotificationForm({
  roles,
  users,
}: {
  roles: { value: string; label: string }[];
  users: Recipient[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<TargetMode>("role");
  const [form, setForm] = useState({
    role: roles.some((role) => role.value === "orang_tua") ? "orang_tua" : roles[0]?.value || "",
    user_id: users[0]?.id || "",
    title: "",
    body: "",
    category: "umum",
    link: "",
  });
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");
    const payload = {
      title: form.title,
      body: form.body,
      category: form.category,
      link: form.link,
      ...(mode === "user" ? { user_id: form.user_id } : { role: form.role }),
    };

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string; sent?: number };
      if (!response.ok) throw new Error(data.error || "Gagal mengirim notifikasi.");
      setForm((current) => ({ ...current, title: "", body: "", link: "" }));
      setMessage(`Notifikasi terkirim ke ${data.sent ?? 0} penerima.`);
      setState("success");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="surface-card p-6">
      <h2 className="text-sm font-bold text-ink">Kirim Notifikasi</h2>
      <p className="mt-1 text-xs text-muted">
        Kirim ke satu pengguna atau seluruh peran. Penerima aktif akan mendapat notifikasi di dashboard.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="n-target">Tujuan</label>
          <select
            id="n-target"
            className="input"
            value={mode}
            onChange={(event) => setMode(event.target.value as TargetMode)}
          >
            <option value="role">Seluruh peran</option>
            <option value="user">Satu pengguna</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="n-category">Kategori</label>
          <select id="n-category" className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>
            {["umum", "akademik", "kehadiran", "penting", "sistem"].map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>
        {mode === "role" ? (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="n-role">Peran Penerima</label>
            <select id="n-role" required className="input" value={form.role} onChange={(e) => set("role", e.target.value)}>
              {roles.map((role) => (
                <option key={role.value} value={role.value}>{role.label}</option>
              ))}
            </select>
          </div>
        ) : (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="n-user">Pengguna Penerima</label>
            <select id="n-user" required className="input" value={form.user_id} onChange={(e) => set("user_id", e.target.value)}>
              {users.length === 0 && <option value="">Tidak ada pengguna aktif</option>}
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name} ({user.username})
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="sm:col-span-2">
          <label className="label" htmlFor="n-title">Judul</label>
          <input
            id="n-title"
            required
            minLength={3}
            maxLength={120}
            className="input"
            placeholder="Contoh: Pengumuman rapat sekolah"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="n-body">Isi Notifikasi</label>
          <textarea
            id="n-body"
            required
            minLength={5}
            maxLength={2000}
            rows={4}
            className="input"
            placeholder="Tuliskan isi pemberitahuan..."
            value={form.body}
            onChange={(e) => set("body", e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="n-link">Tautan (opsional)</label>
          <input
            id="n-link"
            className="input"
            placeholder="/dashboard/siswa atau https://..."
            value={form.link}
            onChange={(e) => set("link", e.target.value)}
          />
          <p className="mt-1 text-[11px] text-muted">Gunakan jalur relatif atau alamat http(s).</p>
        </div>
      </div>
      {message && (
        <p className={`mt-4 text-sm ${state === "error" ? "text-danger" : "text-success"}`}>{message}</p>
      )}
      <button type="submit" disabled={state === "loading" || (mode === "user" && users.length === 0)} className="btn-blue mt-5 disabled:opacity-60">
        {state === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> Mengirim...</> : <><Send className="h-4 w-4" /> Kirim Notifikasi</>}
      </button>
    </form>
  );
}
