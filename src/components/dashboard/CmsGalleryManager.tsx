"use client";

import { useCallback, useEffect, useState } from "react";
import { Images, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import {
  apiFetch,
  asBool,
  asNumber,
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
type ImageResponse = { rows: CmsRow[] };

const ENDPOINT = "/api/admin/cms/galleries";
const perPage = 20;

export function CmsGalleryManager({ canManage }: { canManage: boolean }) {
  const albumFields: CmsField[] = [
    { key: "name", label: "Nama Galeri", kind: "text", required: true, wide: true },
    { key: "slug", label: "Slug", kind: "text", help: "Kosongkan untuk dibuat otomatis dari nama." },
    { key: "cover_url", label: "URL Cover", kind: "text", nullable: true },
    { key: "description", label: "Deskripsi", kind: "textarea", wide: true, nullable: true },
    {
      key: "is_active",
      label: "Tampilkan di website",
      kind: "checkbox",
      wide: true,
    },
  ];

  const imageFields: CmsField[] = [
    { key: "image_url", label: "URL Gambar", kind: "text", required: true, wide: true, placeholder: "https://... atau /gambar/..." },
    { key: "caption", label: "Keterangan", kind: "text", wide: true, nullable: true },
    { key: "sort_order", label: "Urutan", kind: "number", help: "Angka lebih kecil tampil lebih dulu." },
  ];

  const [albums, setAlbums] = useState<CmsRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [albumEditing, setAlbumEditing] = useState<CmsRow | "new" | null>(null);
  const [albumForm, setAlbumForm] = useState<FormState>({});
  const [albumErrors, setAlbumErrors] = useState<Record<string, string>>({});
  const [savingAlbum, setSavingAlbum] = useState(false);
  const [busyAlbum, setBusyAlbum] = useState("");

  const [activeAlbum, setActiveAlbum] = useState<CmsRow | null>(null);
  const [images, setImages] = useState<CmsRow[]>([]);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [imageEditing, setImageEditing] = useState<CmsRow | "new" | null>(null);
  const [imageForm, setImageForm] = useState<FormState>({});
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({});
  const [savingImage, setSavingImage] = useState(false);
  const [busyImage, setBusyImage] = useState("");

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const loadAlbums = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), perPage: String(perPage), q: search });
      const data = await apiFetch<ListResponse>(`${ENDPOINT}?${params}`);
      setAlbums(data.rows ?? []);
      setTotal(Number(data.total ?? 0));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  const loadImages = useCallback(async (albumId: string) => {
    setImageLoading(true);
    setImageError("");
    try {
      const data = await apiFetch<ImageResponse>(`${ENDPOINT}/${albumId}/images`);
      setImages(data.rows ?? []);
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setImageLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlbums();
  }, [loadAlbums]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  function openAlbumForm(row: CmsRow | "new") {
    const initial = toForm(row === "new" ? null : row, albumFields);
    if (row === "new") initial.is_active = true;
    setAlbumForm(initial);
    setAlbumErrors({});
    setAlbumEditing(row);
    setNotice("");
  }

  function setAlbumField(key: string, value: string | number | boolean) {
    setAlbumForm((current) => ({ ...current, [key]: value }));
  }

  async function saveAlbum(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!albumEditing) return;
    setSavingAlbum(true);
    setAlbumErrors({});
    setNotice("");
    const isNew = albumEditing === "new";
    const id = isNew ? "" : String((albumEditing as CmsRow).id);
    try {
      await apiFetch(isNew ? ENDPOINT : `${ENDPOINT}/${id}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(albumForm, albumFields)),
      });
      setAlbumEditing(null);
      setNotice(isNew ? "Galeri berhasil ditambahkan." : "Galeri berhasil diperbarui.");
      await loadAlbums();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setSavingAlbum(false);
    }
  }

  async function removeAlbum(row: CmsRow) {
    if (!window.confirm(`Hapus galeri "${asText(row.name)}" beserta semua fotonya?`)) return;
    setBusyAlbum(asText(row.id));
    setNotice("");
    try {
      await apiFetch(`${ENDPOINT}/${asText(row.id)}`, { method: "DELETE" });
      if (asText(activeAlbum?.id) === asText(row.id)) {
        setActiveAlbum(null);
        setImages([]);
      }
      setNotice("Galeri berhasil dihapus.");
      await loadAlbums();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setBusyAlbum("");
    }
  }

  function selectAlbum(row: CmsRow) {
    setActiveAlbum(row);
    setImageError("");
    setImageEditing(null);
    void loadImages(asText(row.id));
  }

  function openImageForm(row: CmsRow | "new") {
    setImageForm(toForm(row === "new" ? null : row, imageFields));
    setImageErrors({});
    setImageEditing(row);
    setImageError("");
  }

  function setImageField(key: string, value: string | number | boolean) {
    setImageForm((current) => ({ ...current, [key]: value }));
  }

  async function saveImage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!imageEditing || !activeAlbum) return;
    setSavingImage(true);
    setImageErrors({});
    setImageError("");
    const isNew = imageEditing === "new";
    const imageId = isNew ? "" : String((imageEditing as CmsRow).id);
    const base = `${ENDPOINT}/${asText(activeAlbum.id)}/images`;
    try {
      await apiFetch(isNew ? base : `${base}/${imageId}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(imageForm, imageFields)),
      });
      setImageEditing(null);
      setNotice(isNew ? "Foto berhasil ditambahkan." : "Foto berhasil diperbarui.");
      await loadImages(asText(activeAlbum.id));
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setSavingImage(false);
    }
  }

  async function removeImage(row: CmsRow) {
    if (!activeAlbum) return;
    if (!window.confirm("Hapus foto ini dari galeri?")) return;
    setBusyImage(asText(row.id));
    setImageError("");
    try {
      await apiFetch(`${ENDPOINT}/${asText(activeAlbum.id)}/images/${asText(row.id)}`, {
        method: "DELETE",
      });
      setNotice("Foto berhasil dihapus.");
      await loadImages(asText(activeAlbum.id));
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setBusyImage("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="surface-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari galeri..."
                className="input w-full py-2.5 pl-9 sm:w-64"
              />
            </div>
            <button type="button" onClick={() => void loadAlbums()} className="btn-outline px-3 py-2.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Segarkan
            </button>
          </div>
          {canManage && (
            <button type="button" onClick={() => openAlbumForm("new")} className="btn-blue px-3 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" /> Tambah Galeri
            </button>
          )}
        </div>

        {error && <p className="border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{error}</p>}
        {notice && !error && (
          <p className="border-b border-success/20 bg-success/5 px-5 py-3 text-sm text-success">{notice}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Galeri</th>
                <th className="px-5 py-3">Foto</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={4} className="px-5 py-10 text-center text-muted">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td></tr>
              ) : albums.length === 0 ? (
                <tr><td colSpan={4} className="px-5 py-10 text-center text-muted">Belum ada galeri.</td></tr>
              ) : (
                albums.map((row) => (
                  <tr
                    key={asText(row.id)}
                    className={`cursor-pointer hover:bg-canvas/60 ${asText(activeAlbum?.id) === asText(row.id) ? "bg-brand-blue/5" : ""}`}
                    onClick={() => selectAlbum(row)}
                  >
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{asText(row.name)}</p>
                      <p className="text-xs text-muted">/{asText(row.slug)}</p>
                    </td>
                    <td className="px-5 py-3 text-muted">{asNumber(row.image_count)} foto</td>
                    <td className="px-5 py-3 text-xs text-muted">{asBool(row.is_active) ? "Aktif" : "Nonaktif"}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(event) => { event.stopPropagation(); selectAlbum(row); }}
                          title="Kelola foto"
                          className="grid h-8 w-8 place-items-center rounded-lg text-brand-blue hover:bg-brand-blue/10"
                        >
                          <Images className="h-4 w-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={(event) => { event.stopPropagation(); openAlbumForm(row); }}
                              title="Ubah"
                              className="grid h-8 w-8 place-items-center rounded-lg text-navy-900 hover:bg-navy-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={(event) => { event.stopPropagation(); void removeAlbum(row); }}
                              disabled={busyAlbum === asText(row.id)}
                              title="Hapus"
                              className="grid h-8 w-8 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
                            >
                              {busyAlbum === asText(row.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            </button>
                          </>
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
          <span>{total} galeri · Halaman {page} dari {totalPages}</span>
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

      {activeAlbum && (
        <div className="surface-card p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-ink">Foto · {asText(activeAlbum.name)}</h2>
              <p className="mt-1 text-xs text-muted">Foto ditampilkan pada halaman galeri publik sesuai urutan.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void loadImages(asText(activeAlbum.id))} className="btn-outline px-3 py-2 text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> Segarkan
              </button>
              {canManage && (
                <button type="button" onClick={() => openImageForm("new")} className="btn-blue px-3 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Tambah Foto
                </button>
              )}
            </div>
          </div>

          {imageError && <p className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{imageError}</p>}

          {imageLoading ? (
            <p className="mt-6 text-center text-muted"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></p>
          ) : images.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-line bg-canvas p-6 text-center text-sm text-muted">
              Belum ada foto pada galeri ini. Tambahkan URL gambar untuk mengisi album.
            </p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {images.map((image) => (
                <div key={asText(image.id)} className="rounded-xl border border-line bg-canvas p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asText(image.image_url)}
                    alt={asText(image.caption) || "Foto galeri"}
                    className="h-32 w-full rounded-lg border border-line object-cover"
                  />
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{asText(image.caption) || "Tanpa keterangan"}</p>
                      <p className="text-[11px] text-muted">Urutan {asNumber(image.sort_order)}</p>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 gap-1">
                        <button type="button" onClick={() => openImageForm(image)} title="Ubah" className="grid h-7 w-7 place-items-center rounded-lg text-navy-900 hover:bg-white">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeImage(image)}
                          disabled={busyImage === asText(image.id)}
                          title="Hapus"
                          className="grid h-7 w-7 place-items-center rounded-lg text-danger hover:bg-white disabled:opacity-50"
                        >
                          {busyImage === asText(image.id) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {albumEditing && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <form onSubmit={(event) => void saveAlbum(event)} className="surface-card my-4 w-full max-w-2xl p-6 shadow-lift">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">{albumEditing === "new" ? "Tambah Galeri" : "Ubah Galeri"}</h2>
              <button type="button" onClick={() => setAlbumEditing(null)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {renderFields({ fields: albumFields, form: albumForm, errors: albumErrors, idPrefix: "album", onChange: setAlbumField })}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setAlbumEditing(null)} className="btn-outline">Batal</button>
              <button type="submit" disabled={savingAlbum} className="btn-blue disabled:opacity-60">
                {savingAlbum ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {imageEditing && activeAlbum && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <form onSubmit={(event) => void saveImage(event)} className="surface-card my-4 w-full max-w-xl p-6 shadow-lift">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">{imageEditing === "new" ? "Tambah Foto" : "Ubah Foto"}</h2>
                <p className="mt-1 text-xs text-muted">Galeri: {asText(activeAlbum.name)}</p>
              </div>
              <button type="button" onClick={() => setImageEditing(null)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {renderFields({ fields: imageFields, form: imageForm, errors: imageErrors, idPrefix: "image", onChange: setImageField })}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setImageEditing(null)} className="btn-outline">Batal</button>
              <button type="submit" disabled={savingImage} className="btn-blue disabled:opacity-60">
                {savingImage ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
