"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import {
  apiFetch,
  asBool,
  asText,
  errorMessage,
  renderFields,
  toForm,
  toPayload,
  type CmsField,
  type CmsRow,
  type FormState,
} from "./cms-utils";

type ListResponse = { rows: CmsRow[]; total: number };

const ENDPOINT = "/api/admin/cms/announcements";
const perPage = 10;

const AUDIENCES = [
  { value: "public", label: "Semua" },
  { value: "siswa", label: "Siswa" },
  { value: "guru", label: "Guru" },
  { value: "orang_tua", label: "Orang Tua" },
  { value: "admin", label: "Admin" },
];

const PRIORITIES = [
  { value: "normal", label: "Normal" },
  { value: "important", label: "Penting" },
  { value: "urgent", label: "Mendesak" },
];

export function CmsAnnouncementManager({ canManage }: { canManage: boolean }) {
  const fields: CmsField[] = [
    { key: "title", label: "Judul", kind: "text", required: true, wide: true },
    {
      key: "content",
      label: "Isi Pengumuman",
      kind: "richtext",
      required: true,
      wide: true,
      help: "Teks ditampilkan pada dashboard. Tag HTML dibersihkan otomatis.",
    },
    { key: "audience", label: "Penerima", kind: "select", options: AUDIENCES },
    { key: "priority", label: "Prioritas", kind: "select", options: PRIORITIES },
    { key: "start_at", label: "Mulai", kind: "datetime", nullable: true },
    { key: "end_at", label: "Selesai", kind: "datetime", nullable: true },
    {
      key: "is_published",
      label: "Terbitkan pengumuman",
      kind: "checkbox",
      wide: true,
    },
  ];

  const [rows, setRows] = useState<CmsRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [audience, setAudience] = useState("");
  const [published, setPublished] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<CmsRow | "new" | null>(null);
  const [form, setForm] = useState<FormState>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        perPage: String(perPage),
        q: search,
        audience,
        is_published: published,
      });
      const data = await apiFetch<ListResponse>(`${ENDPOINT}?${params}`);
      setRows(data.rows ?? []);
      setTotal(Number(data.total ?? 0));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, audience, published]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, audience, published]);

  function openForm(row: CmsRow | "new") {
    const initial = toForm(row === "new" ? null : row, fields);
    if (row === "new") {
      initial.audience = "public";
      initial.priority = "normal";
      initial.is_published = true;
    }
    setForm(initial);
    setFieldErrors({});
    setEditing(row);
    setNotice("");
  }

  function setField(key: string, value: string | number | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFieldErrors({});
    setNotice("");
    const isNew = editing === "new";
    const id = isNew ? "" : String((editing as CmsRow).id);
    try {
      await apiFetch(isNew ? ENDPOINT : `${ENDPOINT}/${id}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form, fields)),
      });
      setEditing(null);
      setNotice(isNew ? "Pengumuman berhasil ditambahkan." : "Pengumuman berhasil diperbarui.");
      await load();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: CmsRow) {
    if (!window.confirm(`Hapus pengumuman "${asText(row.title)}"?`)) return;
    setBusyId(asText(row.id));
    setNotice("");
    try {
      await apiFetch(`${ENDPOINT}/${asText(row.id)}`, { method: "DELETE" });
      setNotice("Pengumuman berhasil dihapus.");
      await load();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="surface-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari pengumuman..."
                className="input w-full py-2.5 pl-9 sm:w-60"
              />
            </div>
            <select value={audience} onChange={(event) => setAudience(event.target.value)} className="input py-2.5 sm:w-40">
              <option value="">Semua penerima</option>
              {AUDIENCES.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <select value={published} onChange={(event) => setPublished(event.target.value)} className="input py-2.5 sm:w-36">
              <option value="all">Semua status</option>
              <option value="1">Terbit</option>
              <option value="0">Tersembunyi</option>
            </select>
            <button type="button" onClick={() => void load()} className="btn-outline px-3 py-2.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Segarkan
            </button>
          </div>
          {canManage && (
            <button type="button" onClick={() => openForm("new")} className="btn-blue px-3 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" /> Tambah Pengumuman
            </button>
          )}
        </div>

        {error && <p className="border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{error}</p>}
        {notice && !error && (
          <p className="border-b border-success/20 bg-success/5 px-5 py-3 text-sm text-success">{notice}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Pengumuman</th>
                <th className="px-5 py-3">Penerima</th>
                <th className="px-5 py-3">Prioritas</th>
                <th className="px-5 py-3">Masa Berlaku</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">Belum ada pengumuman.</td></tr>
              ) : (
                rows.map((row) => (
                  <tr key={asText(row.id)} className="hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{asText(row.title)}</p>
                      <p className="line-clamp-1 text-xs text-muted">{asText(row.content)}</p>
                    </td>
                    <td className="px-5 py-3 text-muted">
                      {AUDIENCES.find((item) => item.value === asText(row.audience))?.label || asText(row.audience)}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        asText(row.priority) === "urgent"
                          ? "bg-danger/10 text-danger"
                          : asText(row.priority) === "important"
                            ? "bg-warning/10 text-warning"
                            : "bg-navy-50 text-navy-900"
                      }`}>
                        {PRIORITIES.find((item) => item.value === asText(row.priority))?.label || "Normal"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">
                      {asText(row.start_at).replace("T", " ").slice(0, 16) || "—"}
                      {" s/d "}
                      {asText(row.end_at).replace("T", " ").slice(0, 16) || "—"}
                      <span className="ml-2 rounded bg-navy-50 px-1.5 py-0.5 text-[10px]">
                        {asBool(row.is_published) ? "terbit" : "tersembunyi"}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        {canManage ? (
                          <>
                            <button type="button" onClick={() => openForm(row)} title="Ubah" className="grid h-8 w-8 place-items-center rounded-lg text-navy-900 hover:bg-navy-50">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void remove(row)}
                              disabled={busyId === asText(row.id)}
                              title="Hapus"
                              className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
                            >
                              {busyId === asText(row.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
          <span>{total} pengumuman · Halaman {page} dari {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40">
              Sebelumnya
            </button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40">
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <form onSubmit={(event) => void save(event)} className="surface-card my-4 w-full max-w-2xl p-6 shadow-lift">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">{editing === "new" ? "Tambah Pengumuman" : "Ubah Pengumuman"}</h2>
                <p className="mt-1 text-xs text-muted">Field bertanda * wajib diisi.</p>
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {renderFields({ fields, form, errors: fieldErrors, idPrefix: "announcement", onChange: setField })}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline">Batal</button>
              <button type="submit" disabled={saving} className="btn-blue disabled:opacity-60">
                {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
