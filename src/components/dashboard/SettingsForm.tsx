"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import type { SchoolSetting } from "@/types";

const groups = [
  {
    title: "Identitas Sekolah",
    fields: [
      { key: "school_name", label: "Nama Sekolah" },
      { key: "tagline", label: "Tagline" },
      { key: "short_description", label: "Deskripsi Singkat", textarea: true },
      { key: "hero_image_url", label: "URL Gambar Hero" },
    ],
  },
  {
    title: "Profil",
    fields: [
      { key: "history", label: "Sejarah", textarea: true },
      { key: "vision", label: "Visi", textarea: true },
      { key: "mission", label: "Misi", textarea: true },
      { key: "goals", label: "Tujuan", textarea: true },
    ],
  },
  {
    title: "Kontak",
    fields: [
      { key: "address", label: "Alamat", textarea: true },
      { key: "phone", label: "Telepon" },
      { key: "email", label: "Email" },
      { key: "social_facebook", label: "Facebook URL" },
      { key: "social_instagram", label: "Instagram URL" },
      { key: "social_youtube", label: "YouTube URL" },
    ],
  },
  {
    title: "PPDB",
    fields: [
      { key: "ppdb_year", label: "Tahun Ajaran" },
      { key: "ppdb_schedule", label: "Jadwal", textarea: true },
      { key: "ppdb_requirements", label: "Persyaratan", textarea: true },
      { key: "ppdb_flow", label: "Alur Pendaftaran", textarea: true },
    ],
  },
];

export function SettingsForm({ settings, canEdit }: { settings: Record<string, SchoolSetting>; canEdit: boolean }) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(settings).map(([key, item]) => [key, item.value])),
  );
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: values }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal menyimpan.");
      setState("success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {groups.map((group) => (
        <section key={group.title} className="surface-card p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-ink">{group.title}</h2>
            <span className="text-[11px] text-muted">
              {group.fields.filter((field) => settings[field.key]?.is_placeholder).length} nilai contoh
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.fields.map((field) => (
              <div key={field.key} className={field.textarea ? "sm:col-span-2" : ""}>
                <label className="label" htmlFor={field.key}>{field.label}</label>
                {field.textarea ? (
                  <textarea
                    id={field.key}
                    rows={3}
                    disabled={!canEdit}
                    className="input disabled:bg-canvas"
                    value={values[field.key] ?? ""}
                    onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                  />
                ) : (
                  <input
                    id={field.key}
                    disabled={!canEdit}
                    className="input disabled:bg-canvas"
                    value={values[field.key] ?? ""}
                    onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      {state === "error" && <p className="text-sm text-danger">{message}</p>}
      {state === "success" && <p className="text-sm font-semibold text-success">Pengaturan berhasil disimpan.</p>}

      {canEdit && (
        <button type="submit" disabled={state === "loading"} className="btn-primary disabled:opacity-60">
          {state === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : <><Save className="h-4 w-4" /> Simpan Pengaturan</>}
        </button>
      )}
    </form>
  );
}
