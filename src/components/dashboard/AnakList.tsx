"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GraduationCap, School, Search, UserRound } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export type AnakItem = {
  id: string;
  nis: string;
  full_name: string;
  status: string;
  photo_url: string | null;
  class_name: string | null;
  department_name: string | null;
  relation: string;
  verified_at: string;
};

const statusLabels: Record<string, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  graduated: "Lulus",
  transferred: "Pindah",
};

export function AnakList({ items }: { items: AnakItem[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [item.full_name, item.nis, item.class_name, item.department_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [items, query]);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={UserRound}
        title="Belum ada data anak yang terhubung"
        description="Relasi orang tua dan siswa harus dibuat serta diverifikasi administrator sebelum data ditampilkan."
      />
    );
  }

  return (
    <div>
      <div className="mb-4 max-w-sm">
        <label className="label" htmlFor="cari-anak">Cari Anak</label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            id="cari-anak"
            className="input pl-9"
            placeholder="Nama, NIS, atau kelas"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Search} title="Tidak ada hasil" description="Ubah kata kunci pencarian Anda." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((child) => (
            <Link
              key={child.id}
              href={`/dashboard/orang-tua/anak/${encodeURIComponent(child.id)}`}
              className="surface-card block p-6 transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-900">
                  <UserRound className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{child.full_name}</p>
                  <p className="text-xs text-muted">NIS {child.nis} · {child.relation}</p>
                </div>
              </div>
              <div className="mt-4 space-y-1.5 text-xs text-muted">
                <p className="flex items-center gap-2"><School className="h-3.5 w-3.5" /> {child.class_name || "Kelas belum ditentukan"}</p>
                <p className="flex items-center gap-2"><GraduationCap className="h-3.5 w-3.5" /> {child.department_name || "Program keahlian belum ditentukan"}</p>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="rounded-lg bg-success/10 px-2 py-1 text-[11px] font-bold text-success">
                  {statusLabels[child.status] || child.status}
                </span>
                <span className="text-xs font-bold text-brand-blue">Lihat detail →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
