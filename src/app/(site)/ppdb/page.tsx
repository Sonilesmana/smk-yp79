import type { Metadata } from "next";
import { CheckCircle2, ClipboardCheck, FileText, Users } from "lucide-react";
import { PPDBForm } from "@/components/site/PPDBForm";
import { PageHero } from "@/components/site/PageHero";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { getPublicDepartments, getPublicSettings } from "@/lib/services/public-content";

export const metadata: Metadata = { title: "PPDB Online" };

export default async function PPDBPage() {
  const [settings, departments] = await Promise.all([
    getPublicSettings(),
    getPublicDepartments(),
  ]);
  const value = (key: string, fallback = "Belum diisi.") => settings[key]?.value || fallback;

  const steps = [
    { icon: FileText, title: "Isi formulir", text: "Lengkapi data calon siswa dan pilih program keahlian." },
    { icon: ClipboardCheck, title: "Verifikasi berkas", text: "Petugas sekolah memeriksa data dan dokumen pendaftaran." },
    { icon: CheckCircle2, title: "Pengumuman", text: "Hasil seleksi diumumkan setelah proses verifikasi selesai." },
  ];

  return (
    <>
      <PageHero
        eyebrow="Penerimaan Peserta Didik Baru"
        title={`PPDB ${value("ppdb_year", "")}`.trim()}
        description="Daftar online dengan data yang tervalidasi dan status pendaftaran yang dapat dipantau."
      />
      <div className="container-page section space-y-12">
        <section className="grid gap-5 lg:grid-cols-3">
          {[
            { icon: Users, title: "Tahun Ajaran", body: value("ppdb_year") },
            { icon: ClipboardCheck, title: "Jadwal Pendaftaran", body: value("ppdb_schedule") },
            { icon: FileText, title: "Persyaratan", body: value("ppdb_requirements") },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="surface-card p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-900">
                  <Icon className="h-5 w-5" />
                </span>
                <PlaceholderBadge show={Boolean(settings.ppdb_year?.is_placeholder)} />
              </div>
              <h2 className="mt-4 text-sm font-bold text-ink">{title}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-7 text-muted">{body}</p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-5 text-xl font-extrabold text-ink">Alur Pendaftaran</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <div key={title} className="surface-card p-6">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-blue/10 text-brand-blue">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-extrabold text-line">0{index + 1}</span>
                </div>
                <h3 className="mt-4 font-bold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{text}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted">
            {value("ppdb_flow")}
          </p>
        </section>

        <section>
          <h2 className="mb-5 text-xl font-extrabold text-ink">Program Keahlian yang Dibuka</h2>
          {departments.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {departments.map((department) => (
                <span
                  key={department.id}
                  className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink"
                >
                  {department.name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Belum ada program keahlian yang tersedia.</p>
          )}
        </section>

        <section className="grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
          <PPDBForm departments={departments} />
          <aside className="space-y-4">
            <div className="surface-card p-6">
              <h3 className="text-sm font-bold text-ink">FAQ Singkat</h3>
              <div className="mt-4 space-y-4 text-sm">
                <div>
                  <p className="font-semibold text-ink">Apakah pendaftaran berbayar?</p>
                  <p className="mt-1 text-muted">Informasi biaya belum diisi — hubungi sekolah untuk konfirmasi.</p>
                </div>
                <div>
                  <p className="font-semibold text-ink">Kapan hasil diumumkan?</p>
                  <p className="mt-1 text-muted">{value("ppdb_schedule")}</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-navy-900 p-6 text-white">
              <h3 className="text-sm font-bold">Butuh bantuan?</h3>
              <p className="mt-2 text-sm leading-7 text-white/70">
                Hubungi sekolah melalui kontak yang tersedia di halaman Kontak.
              </p>
            </div>
          </aside>
        </section>
      </div>
    </>
  );
}
