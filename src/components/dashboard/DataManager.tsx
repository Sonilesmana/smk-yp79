"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { displayValue, type ResourceDef } from "@/lib/admin/resources";
import type { SelectOption } from "@/lib/admin/options";
import { parseList } from "@/lib/utils";

type Row = Record<string, unknown>;
type Credential = { name: string; username: string; password: string };
type FormValue = string | number | boolean;

export function DataManager({
  resource,
  options,
  canManage,
  canExport,
  canGenerateAccounts,
}: {
  resource: ResourceDef;
  options: Record<string, SelectOption[]>;
  canManage: boolean;
  canExport: boolean;
  canGenerateAccounts: boolean;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [form, setForm] = useState<Record<string, FormValue>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const [qr, setQr] = useState<{ id: string; name: string } | null>(null);
  const [credentials, setCredentials] = useState<Credential[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), perPage: String(perPage) });
      if (search) params.set("q", search);
      const response = await fetch(`/api/admin/data/${resource.key}?${params}`);
      const data = (await response.json()) as {
        rows?: Row[];
        total?: number;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Gagal memuat data.");
      setRows(data.rows ?? []);
      setTotal(Number(data.total ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [resource.key, page, search]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, resource.key]);

  function openForm(row: Row | "new") {
    const values: Record<string, FormValue> = {};
    for (const field of resource.fields) {
      const raw = row === "new" ? "" : row[field.key];
      values[field.key] =
        field.kind === "boolean"
          ? Number(raw ?? 0) === 1
          : field.kind === "list"
            ? parseList(raw).join("\n")
            : raw === null || raw === undefined
              ? ""
              : (raw as FormValue);
    }
    setForm(values);
    setFieldErrors({});
    setEditing(row);
    setNotice("");
  }

  function setField(key: string, value: FormValue) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFieldErrors({});
    setNotice("");
    const isNew = editing === "new";
    const id = isNew ? null : (editing as Row).id;
    try {
      const response = await fetch(
        `/api/admin/data/${resource.key}${isNew ? "" : `/${id}`}`,
        {
          method: isNew ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const data = (await response.json()) as {
        error?: string;
        details?: Record<string, string>;
      };
      if (!response.ok) {
        if (data.details) setFieldErrors(data.details);
        throw new Error(data.error || "Gagal menyimpan data.");
      }
      setEditing(null);
      setNotice(isNew ? "Data berhasil ditambahkan." : "Data berhasil diperbarui.");
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: Row) {
    const label = String(row.full_name || row.name || row.id);
    if (!window.confirm(`Hapus data "${label}"? Tindakan ini tidak dapat dibatalkan.`)) return;
    setBusy(String(row.id));
    try {
      const response = await fetch(`/api/admin/data/${resource.key}/${row.id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal menghapus data.");
      setNotice("Data berhasil dihapus.");
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy("");
    }
  }

  async function exportExcel() {
    setBusy("export");
    try {
      const response = await fetch(`/api/admin/excel/${resource.key}`);
      if (!response.ok) throw new Error("Gagal menyiapkan file Excel.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `data-${resource.key}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gagal mengunduh file.");
    } finally {
      setBusy("");
    }
  }

  async function importExcel(file: File) {
    setBusy("import");
    setNotice("");
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch(`/api/admin/excel/${resource.key}`, {
        method: "POST",
        body,
      });
      const data = (await response.json()) as {
        imported?: number;
        skipped?: number;
        errors?: string[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Gagal mengimport file.");
      setNotice(
        `${data.imported ?? 0} baris berhasil diimpor${data.skipped ? `, ${data.skipped} baris dilewati` : ""}.`,
      );
      if (data.errors?.length) console.warn("Baris dilewati:", data.errors);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function generateAccounts() {
    if (!window.confirm(`Buat akun untuk seluruh ${resource.label} yang belum memiliki akun?`)) {
      return;
    }
    setBusy("accounts");
    setNotice("");
    setCredentials(null);
    try {
      const response = await fetch("/api/admin/accounts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: resource.key }),
      });
      const data = (await response.json()) as {
        created?: number;
        credentials?: Credential[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Gagal membuat akun.");
      setCredentials(data.credentials ?? []);
      setNotice(`${data.created ?? 0} akun berhasil dibuat.`);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy("");
    }
  }

  async function generateOneAccount(row: Row) {
    setBusy(String(row.id));
    try {
      const response = await fetch("/api/admin/accounts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: resource.key, ids: [row.id] }),
      });
      const data = (await response.json()) as {
        created?: number;
        credentials?: Credential[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Gagal membuat akun.");
      setCredentials(data.credentials ?? []);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="surface-card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-line p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Cari ${resource.label.toLowerCase()}...`}
                className="input w-full py-2.5 pl-9 sm:w-72"
              />
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-xs font-bold text-muted hover:bg-canvas"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Segarkan
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {canExport && (
              <button
                type="button"
                onClick={() => void exportExcel()}
                disabled={busy === "export"}
                className="btn-outline px-3 py-2 text-xs disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            )}
            {canManage && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importExcel(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy === "import"}
                  className="btn-outline px-3 py-2 text-xs disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" /> Import
                </button>
                {resource.supportsAccounts && canGenerateAccounts && (
                  <button
                    type="button"
                    onClick={() => void generateAccounts()}
                    disabled={busy === "accounts"}
                    className="btn-outline px-3 py-2 text-xs disabled:opacity-60"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Buat Akun Massal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openForm("new")}
                  className="btn-blue px-3 py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah
                </button>
              </>
            )}
          </div>
        </div>

        {error && <p className="border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{error}</p>}
        {notice && !error && (
          <p className="border-b border-success/20 bg-success/5 px-5 py-3 text-sm text-success">
            {notice}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                {resource.listColumns.map((column) => (
                  <th key={column.key} className="px-5 py-3">{column.label}</th>
                ))}
                {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={resource.listColumns.length + 1} className="px-5 py-10 text-center text-muted">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={resource.listColumns.length + 1} className="px-5 py-10 text-center text-muted">
                    Belum ada data. Tambah data baru atau import dari Excel.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={String(row.id)} className="hover:bg-canvas/60">
                    {resource.listColumns.map((column) => (
                      <td key={column.key} className="px-5 py-3 text-muted">
                        {displayValue(column.key, row[column.key])}
                      </td>
                    ))}
                    {canManage && (
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {resource.hasQr && (
                            <button
                              type="button"
                              onClick={() =>
                                setQr({ id: String(row.id), name: String(row.full_name) })
                              }
                              className="grid h-8 w-8 place-items-center rounded-lg text-brand-blue hover:bg-brand-blue/10"
                              title="Lihat kartu QR"
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                          )}
                          {resource.supportsAccounts &&
                            canGenerateAccounts &&
                            !row.account_username && (
                              <button
                                type="button"
                                onClick={() => void generateOneAccount(row)}
                                disabled={busy === row.id}
                                className="grid h-8 w-8 place-items-center rounded-lg text-warning hover:bg-warning/10"
                                title="Buat akun"
                              >
                                <KeyRound className="h-4 w-4" />
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => openForm(row)}
                            className="grid h-8 w-8 place-items-center rounded-lg text-navy-900 hover:bg-navy-50"
                            title="Ubah"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(row)}
                            disabled={busy === row.id}
                            className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10"
                            title="Hapus"
                          >
                            {busy === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
          <span>
            {total} data · Halaman {page} dari {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
            >
              Berikutnya <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <form
            onSubmit={(event) => void save(event)}
            className="surface-card my-4 w-full max-w-3xl p-6 shadow-lift"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  {editing === "new" ? `Tambah ${resource.singular}` : `Ubah ${resource.singular}`}
                </h2>
                <p className="mt-1 text-xs text-muted">Field bertanda * wajib diisi.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {resource.fields.map((field) => {
                const value = form[field.key] ?? "";
                const error = fieldErrors[field.key];
                const wide = field.kind === "textarea" || field.kind === "list";
                return (
                  <div key={field.key} className={wide ? "sm:col-span-2" : ""}>
                    <label className="label" htmlFor={`f-${field.key}`}>
                      {field.label}{field.required && " *"}
                    </label>
                    {field.kind === "boolean" ? (
                      <label className="inline-flex items-center gap-2">
                        <input
                          id={`f-${field.key}`}
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(event) => setField(field.key, event.target.checked)}
                          className="h-4 w-4 rounded border-line text-brand-blue"
                        />
                        <span className="text-sm text-muted">Ya</span>
                      </label>
                    ) : field.kind === "select" ? (
                      <select
                        id={`f-${field.key}`}
                        className="input"
                        value={String(value)}
                        onChange={(event) => setField(field.key, event.target.value)}
                      >
                        <option value="">— Pilih —</option>
                        {(field.options ?? options[field.reference ?? ""] ?? []).map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    ) : field.kind === "textarea" || field.kind === "list" ? (
                      <textarea
                        id={`f-${field.key}`}
                        rows={3}
                        className="input"
                        value={String(value)}
                        onChange={(event) => setField(field.key, event.target.value)}
                      />
                    ) : (
                      <input
                        id={`f-${field.key}`}
                        type={field.kind === "date" ? "date" : field.kind === "email" ? "email" : "text"}
                        className="input"
                        value={String(value)}
                        onChange={(event) =>
                          setField(
                            field.key,
                            field.kind === "number" ? event.target.value : event.target.value,
                          )
                        }
                      />
                    )}
                    {field.help && !error && <p className="mt-1 text-[11px] text-muted">{field.help}</p>}
                    {error && <p className="mt-1 text-[11px] font-semibold text-danger">{error}</p>}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline">
                Batal
              </button>
              <button type="submit" disabled={saving} className="btn-blue disabled:opacity-60">
                {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {qr && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-navy-950/60 p-4">
          <div className="surface-card w-full max-w-sm p-6 text-center">
            <h2 className="text-sm font-bold text-ink">Kartu QR · {qr.name}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/admin/students/qr/${qr.id}`}
              alt={`QR ${qr.name}`}
              className="mx-auto mt-4 h-56 w-56 rounded-xl border border-line bg-white p-2"
            />
            <p className="mt-3 text-xs text-muted">
              QR ini untuk presensi. Token unik dibuat saat data siswa dibuat.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <a
                href={`/api/admin/students/qr/${qr.id}`}
                target="_blank"
                rel="noreferrer"
                className="btn-outline py-2 text-xs"
              >
                Buka Gambar
              </a>
              <button type="button" onClick={() => setQr(null)} className="btn-blue py-2 text-xs">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {credentials && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <div className="surface-card my-4 w-full max-w-2xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Akun berhasil dibuat</h2>
                <p className="mt-1 text-sm text-muted">
                  Simpan kredensial ini sekarang. Password hanya ditampilkan sekali.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCredentials(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {credentials.length === 0 ? (
              <p className="mt-6 text-sm text-muted">Tidak ada data yang memerlukan akun baru.</p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-canvas text-xs font-bold uppercase text-muted">
                    <tr>
                      <th className="px-3 py-2">Nama</th>
                      <th className="px-3 py-2">Username</th>
                      <th className="px-3 py-2">Password</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {credentials.map((credential) => (
                      <tr key={credential.username}>
                        <td className="px-3 py-2 text-ink">{credential.name}</td>
                        <td className="px-3 py-2 font-mono text-xs text-muted">{credential.username}</td>
                        <td className="px-3 py-2 font-mono text-xs text-brand-blue">{credential.password}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => setCredentials(null)} className="btn-blue py-2 text-xs">
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {canExport && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Export menghasilkan template dengan header sesuai field. Import menerima header label atau kunci field.
        </p>
      )}
    </div>
  );
}
