import type { Metadata } from "next";
import { Building2, GraduationCap, Target, Users } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { ProgramCard } from "@/components/site/Cards";
import { getPrograms, getSettings } from "@/lib/services/content";

export const metadata: Metadata = { title: "Profil Sekolah" };
export const dynamic = "force-dynamic";

export default async function ProfilPage() {
  const [settings, programs] = await Promise.all([getSettings(), getPrograms()]);
  const value = (key: string, fallback = "Belum diisi.") => settings[key]?.value || fallback;

  const blocks = [
    { key: "history", label: "Sejarah Singkat", icon: Building2 },
    { key: "vision", label: "Visi", icon: Target },
    { key: "mission", label: "Misi", icon: GraduationCap },
    { key: "goals", label: "Tujuan Sekolah", icon: Users },
  ];

  return (
    <>
      <PageHero
        eyebrow="Profil Sekolah"
        title="Kenali sekolah kami"
        description="Informasi resmi, identitas, dan gambaran umum lembaga."
      />
      <div className="container-page section space-y-12">
        <div className="grid gap-5 md:grid-cols-2">
          {blocks.map(({ key, label, icon: Icon }) => (
            <section key={key} className="surface-card p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Icon className="h-4 w-4 text-brand-blue" /> {label}
                </h2>
                <PlaceholderBadge show={Boolean(settings[key]?.is_placeholder)} />
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-8 text-muted">{value(key)}</p>
            </section>
          ))}
        </div>

        <section className="surface-card p-6">
          <h2 className="text-lg font-bold text-ink">Struktur Organisasi &amp; Kepala Sekolah</h2>
          <p className="mt-3 text-sm leading-8 text-muted">
            Struktur organisasi dan profil kepala sekolah belum diisi. Ubah melalui Dashboard → Pengaturan Website.
          </p>
        </section>

        <section>
          <h2 className="mb-5 text-xl font-extrabold text-ink">Fasilitas &amp; Program Unggulan</h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {programs.length > 0 ? (
              programs.map((program) => <ProgramCard key={program.id} program={program} />)
            ) : (
              <p className="text-sm text-muted md:col-span-2 lg:col-span-3">
                Belum ada program keahlian yang dipublikasikan.
              </p>
            )}
          </div>
        </section>

        <section className="surface-card p-6">
          <h2 className="text-lg font-bold text-ink">Identitas Resmi Sekolah</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Nama Sekolah", value("school_name")],
              ["NPSN", "Belum diisi"],
              ["Alamat", value("address")],
              ["Telepon", value("phone")],
              ["Email", value("email")],
              ["Akreditasi", "Belum diisi"],
            ].map(([label, content]) => (
              <div key={label}>
                <dt className="text-xs font-bold uppercase tracking-wide text-muted">{label}</dt>
                <dd className="mt-1 text-ink">{content}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
