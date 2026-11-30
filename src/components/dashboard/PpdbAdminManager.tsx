"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Loader2, RefreshCw, Search } from "lucide-react";
import {
  apiFetch,
  asText,
  errorMessage,
  type CmsRow,
  type SelectOption,
} from "./cms-utils";

type ListResponse = { rows: CmsRow[]; total: number };
type DocumentResponse = { rows: CmsRow[] };

const ENDPOINT = "/api/admin/ppdb";
const perPage = 20;

const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "submitted", label: "Diajukan" },
  { value: "verifying", label: "Diverifikasi" },
  { value: "needs_revision", label: "Perlu Perbaikan" },
  { value: "verified", label: "Terverifikasi" },
  { value: "accepted", label: "Diterima" },
  { value: "rejected", label: "Ditolak" },
];

function statusClass(status: string): string {
  if (status === "accepted") return "bg-success/10 text-success";
  if (status === "rejected") return "bg-danger/10 text-danger";
  if (status === "verified" || status === "verifying") return "bg-brand-blue/10 text-brand-blue";
  if (status === "needs_revision") return "bg-warning/10 text-warning";
  return "bg-navy-50 text-navy-900";
}

export function PpdbAdminManager({
  canManage,
  options,
}: {
  canManage: boolean;
  options: Record<string, SelectOption[]>;
}) {
  const departments = options.departments ?? [];
  const years = options["academic-years"] ?? [];
  const classes = options.classes ?? [];

  const [rows, setRows] = useState<CmsRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [detail, setDetail] = useState<CmsRow | null>(null);
  const [documents, setDocuments] = useState<CmsRow[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);

  const [statusValue, setStatusValue] = useState("verifying");
  const [notes, setNotes] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const [nis, setNis] = useState("");
  const [classId, setClassId] = useState("");
  const [acceptDepartment, setAcceptDepartment] = useState("");
  const [acceptYear, setAcceptYear] = useState("");
  const [savingAccept, setSavingAccept] = useState(false);

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        perPage: String(perPage),
        q: search,
        status,
        department_id: department,
        academic_year_id: year,
      });
      const data = await apiFetch<ListResponse>(`${ENDPOINT}?${params}`);
      setRows(data.rows ?? []);
      setTotal(Number(data.total ?? 0));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, department, year]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, status, department, year]);

  async function openDetail(row: CmsRow) {
    setDetail(row);
    setNotice("");
    setStatusValue(asText(row.status) || "verifying");
    setNotes(asText(row.verification_notes));
    setNis("");
    setClassId(asText(row.class_id));
    setAcceptDepartment(asText(row.department_id));
    setAcceptYear(asText(row.academic_year_id));
    setDocumentsLoading(true);
    setDocuments([]);
    try {
      const data = await apiFetch<DocumentResponse>(`${ENDPOINT}/${asText(row.id)}/documents`);
      setDocuments(data.rows ?? []);
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setDocumentsLoading(false);
    }
  }

  async function saveStatus(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSavingStatus(true);
    setNotice("");
    try {
      await apiFetch(`${ENDPOINT}/${asText(detail.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: statusValue, verification_notes: notes || null }),
      });
      setNotice("Status pendaftaran berhasil diperbarui.");
      setDetail({ ...detail, status: statusValue, verification_notes: notes });
      await load();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setSavingStatus(false);
    }
  }

  async function acceptApplicant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    if (!nis.trim()) {
      setNotice("NIS wajib diisi untuk menerima pendaftar.");
      return;
    }
    setSavingAccept(true);
    setNotice("");
    try {
      await apiFetch(`${ENDPOINT}/${asText(detail.id)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nis: nis.trim(),
          class_id: classId || null,
          department_id: acceptDepartment || null,
          academic_year_id: acceptYear || null,
        }),
      });
      setNotice(`Pendaftar diterima. Data siswa dengan NIS ${nis.trim()} telah dibuat.`);
      setDetail(null);
      await load();
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      setSavingAccept(false);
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
                placeholder="Cari nama/no. pendaftaran..."
                className="input w-full py-2.5 pl-9 sm:w-72"
              />
            </div>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="input py-2.5 sm:w-44">
              <option value="">Semua status</option>
              {STATUSES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
            <select value={department} onChange={(event) => setDepartment(event.target.value)} className="input py-2.5 sm:w-52">
              <option value="">Semua program</option>
              {departments.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
            <select value={year} onChange={(event) => setYear(event.target.value)} className="input py-2.5 sm:w-44">
              <option value="">Semua tahun</option>
              {years.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
            <button type="button" onClick={() => void load()} className="btn-outline px-3 py-2.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Segarkan
            </button>
          </div>
          <p className="text-xs text-muted">{total} pendaftaran ditemukan</p>
        </div>

        {error && <p className="border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger">{error}</p>}
        {notice && !error && (
          <p className="border-b border-success/20 bg-success/5 px-5 py-3 text-sm text-success">{notice}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">No. Pendaftaran</th>
                <th className="px-5 py-3">Nama</th>
                <th className="px-5 py-3">Program</th>
                <th className="px-5 py-3">Tahun Ajaran</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">Belum ada pendaftaran.</td></tr>
              ) : (
                rows.map((row) => (
                  <tr key={asText(row.id)} className="hover:bg-canvas/60">
                    <td className="px-5 py-3 font-mono text-xs text-ink">{asText(row.registration_no)}</td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{asText(row.full_name)}</p>
                      <p className="text-xs text-muted">{asText(row.phone)}</p>
                    </td>
                    <td className="px-5 py-3 text-muted">{asText(row.department_name) || "—"}</td>
                    <td className="px-5 py-3 text-xs text-muted">{asText(row.academic_year_name) || "—"}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass(asText(row.status))}`}>
                        {STATUSES.find((item) => item.value === asText(row.status))?.label || asText(row.status)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetail(row)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-brand-blue hover:bg-brand-blue/5"
                      >
                        <Eye className="h-3.5 w-3.5" /> Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
          <span>Halaman {page} dari {totalPages}</span>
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

      {detail && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 sm:p-8">
          <div className="surface-card my-4 w-full max-w-3xl p-6 shadow-lift">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="font-mono text-xs text-muted">{asText(detail.registration_no)}</p>
                <h2 className="mt-1 text-lg font-bold text-ink">{asText(detail.full_name)}</h2>
                <p className="mt-1 text-xs text-muted">
                  {asText(detail.department_name) || "—"} · {asText(detail.academic_year_name) || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label="Tutup"
                className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-muted hover:bg-canvas"
              >
                Tutup
              </button>
            </div>

            <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs text-muted">NISN</p><p className="font-semibold text-ink">{asText(detail.nisn) || "—"}</p></div>
              <div><p className="text-xs text-muted">Jenis Kelamin</p><p className="font-semibold text-ink">{asText(detail.gender) === "L" ? "Laki-laki" : asText(detail.gender) === "P" ? "Perempuan" : "—"}</p></div>
              <div><p className="text-xs text-muted">Tempat, Tanggal Lahir</p><p className="font-semibold text-ink">{asText(detail.birth_place) || "—"}, {asText(detail.birth_date).slice(0, 10) || "—"}</p></div>
              <div><p className="text-xs text-muted">Telepon</p><p className="font-semibold text-ink">{asText(detail.phone) || "—"}</p></div>
              <div><p className="text-xs text-muted">Email</p><p className="font-semibold text-ink">{asText(detail.email) || "—"}</p></div>
              <div><p className="text-xs text-muted">Asal Sekolah</p><p className="font-semibold text-ink">{asText(detail.previous_school) || "—"}</p></div>
              <div className="sm:col-span-2"><p className="text-xs text-muted">Alamat</p><p className="font-semibold text-ink">{asText(detail.address) || "—"}</p></div>
              <div><p className="text-xs text-muted">Nama Orang Tua</p><p className="font-semibold text-ink">{asText(detail.parent_name) || "—"}</p></div>
              <div><p className="text-xs text-muted">Telepon Orang Tua</p><p className="font-semibold text-ink">{asText(detail.parent_phone) || "—"}</p></div>
            </div>

            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-line bg-canvas p-4">
                <h3 className="text-sm font-bold text-ink">Dokumen Pendaftaran</h3>
                {documentsLoading ? (
                  <p className="mt-3 text-xs text-muted"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Memuat dokumen...</p>
                ) : documents.length === 0 ? (
                  <p className="mt-3 text-xs leading-6 text-muted">
                    Belum ada dokumen. Formulir publik belum menyediakan unggah berkas, sehingga tabel
                    dokumen dapat kosong.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {documents.map((document) => (
                      <li key={asText(document.id)} className="rounded-lg border border-line bg-white p-3 text-xs">
                        <p className="font-bold text-ink">{asText(document.document_type)}</p>
                        <a href={asText(document.file_url)} target="_blank" rel="noreferrer" className="text-brand-blue underline">
                          Lihat berkas
                        </a>
                        <p className="mt-1 text-muted">Status: {asText(document.status)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {canManage ? (
                <section className="rounded-xl border border-line bg-canvas p-4">
                  <h3 className="text-sm font-bold text-ink">Perbarui Status</h3>
                  <form onSubmit={(event) => void saveStatus(event)} className="mt-3 space-y-3">
                    <div>
                      <label className="label" htmlFor="ppdb-status">Status</label>
                      <select id="ppdb-status" className="input" value={statusValue} onChange={(event) => setStatusValue(event.target.value)}>
                        {STATUSES.map((item) => (
                          <option key={item.value} value={item.value}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor="ppdb-notes">Catatan Verifikasi</label>
                      <textarea
                        id="ppdb-notes"
                        rows={3}
                        className="input"
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Tulis hasil pemeriksaan berkas..."
                      />
                    </div>
                    <button type="submit" disabled={savingStatus} className="btn-blue w-full py-2 text-xs disabled:opacity-60">
                      {savingStatus ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...</> : "Simpan Status"}
                    </button>
                  </form>
                </section>
              ) : (
                <section className="rounded-xl border border-line bg-canvas p-4">
                  <h3 className="text-sm font-bold text-ink">Status Saat Ini</h3>
                  <p className="mt-3 text-xs text-muted">{asText(detail.verification_notes) || "Tidak ada catatan verifikasi."}</p>
                </section>
              )}
            </div>

            {canManage && (
              <section className="mt-5 rounded-xl border border-brand-blue/20 bg-brand-blue/5 p-4">
                <h3 className="text-sm font-bold text-ink">Terima Pendaftar</h3>
                <p className="mt-1 text-xs leading-6 text-muted">
                  Status harus <strong>terverifikasi</strong> atau <strong>diterima</strong>. Penerimaan
                  membuat data siswa baru (bukan akun login; gunakan generator akun jika diperlukan).
                </p>
                <form onSubmit={(event) => void acceptApplicant(event)} className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="ppdb-nis">NIS *</label>
                    <input id="ppdb-nis" className="input" value={nis} onChange={(event) => setNis(event.target.value)} required />
                  </div>
                  <div>
                    <label className="label" htmlFor="ppdb-class">Kelas</label>
                    <select id="ppdb-class" className="input" value={classId} onChange={(event) => setClassId(event.target.value)}>
                      <option value="">— Tanpa kelas —</option>
                      {classes.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="ppdb-department">Program Keahlian</label>
                    <select id="ppdb-department" className="input" value={acceptDepartment} onChange={(event) => setAcceptDepartment(event.target.value)}>
                      <option value="">— Gunakan data pendaftaran —</option>
                      {departments.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="ppdb-year">Tahun Ajaran</label>
                    <select id="ppdb-year" className="input" value={acceptYear} onChange={(event) => setAcceptYear(event.target.value)}>
                      <option value="">— Gunakan data pendaftaran —</option>
                      {years.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" disabled={savingAccept} className="btn-blue w-full py-2 text-xs disabled:opacity-60">
                      {savingAccept ? <><Loader2 className="h-4 w-4 animate-spin" /> Memproses...</> : "Terima & Buat Siswa"}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
