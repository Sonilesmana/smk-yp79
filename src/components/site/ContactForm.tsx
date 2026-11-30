"use client";

import { useState } from "react";
import { Loader2, Mail, Send } from "lucide-react";

export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    try {
      const response = await fetch("/api/kontak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Pesan gagal dikirim.");
      setForm({ name: "", email: "", subject: "", message: "" });
      setState("success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="surface-card p-6 sm:p-8">
      <h2 className="text-lg font-bold text-ink">Kirim Pesan</h2>
      <p className="mt-1 text-sm text-muted">Pesan disimpan di database sekolah dan dibaca oleh administrator.</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-name">Nama *</label>
          <input id="c-name" required className="input" value={form.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="c-email">Email *</label>
          <input id="c-email" type="email" required className="input" value={form.email} onChange={(e) => set("email", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="c-subject">Subjek</label>
          <input id="c-subject" className="input" value={form.subject} onChange={(e) => set("subject", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="c-message">Pesan *</label>
          <textarea id="c-message" required rows={5} className="input" value={form.message} onChange={(e) => set("message", e.target.value)} />
        </div>
      </div>
      {state === "error" && (
        <p className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{message}</p>
      )}
      {state === "success" && (
        <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success">
          <Mail className="h-4 w-4" /> Pesan berhasil dikirim. Terima kasih.
        </p>
      )}
      <button type="submit" disabled={state === "loading"} className="btn-blue mt-6 disabled:opacity-60">
        {state === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> Mengirim...</> : <><Send className="h-4 w-4" /> Kirim Pesan</>}
      </button>
    </form>
  );
}
