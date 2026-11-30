import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, BriefcaseBusiness, FlaskConical, Laptop } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { getPublicProgramBySlug, getPublicPrograms } from "@/lib/services/public-content";
import { parseList } from "@/lib/utils";

export async function generateStaticParams() {
  const programs = await getPublicPrograms();
  return programs.map((program) => ({ slug: program.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const program = await getPublicProgramBySlug(slug);
  return { title: program?.name || "Program Keahlian" };
}

export default async function ProgramDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const program = await getPublicProgramBySlug(slug);
  if (!program) notFound();

  const sections = [
    { title: "Kompetensi yang Dipelajari", icon: Laptop, items: parseList(program.competencies) },
    { title: "Kurikulum / Mata Pelajaran", icon: FlaskConical, items: parseList(program.curriculum) },
    { title: "Laboratorium & Fasilitas", icon: FlaskConical, items: parseList(program.facilities) },
    { title: "Proyek Praktik Siswa", icon: Laptop, items: parseList(program.projects) },
    { title: "Peluang Kerja", icon: BriefcaseBusiness, items: parseList(program.careers) },
    { title: "Sertifikasi Kompetensi", icon: Award, items: parseList(program.certification) },
  ];

  return (
    <>
      <PageHero eyebrow="Program Keahlian" title={program.name} description={program.description} />
      <div className="container-page section space-y-10">
        <Link
          href="/program-keahlian"
          className="inline-flex items-center gap-2 text-sm font-bold text-brand-blue hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke daftar program
        </Link>

        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
            {program.image_url && (
              <Image
                src={program.image_url}
                alt={program.name}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover"
              />
            )}
          </div>
          <div className="surface-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Tentang program</h2>
              <PlaceholderBadge show={Boolean(program.is_placeholder)} />
            </div>
            <p className="mt-3 text-sm leading-8 text-muted">{program.description}</p>
            <p className="mt-4 rounded-xl bg-navy-50 p-4 text-xs leading-6 text-navy-900">
              Konten program ini dapat diubah melalui Dashboard → Program Keahlian.
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {sections.map(({ title, icon: Icon, items }) => (
            <section key={title} className="surface-card p-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Icon className="h-4 w-4 text-brand-blue" /> {title}
              </h2>
              {items.length > 0 ? (
                <ul className="mt-4 space-y-2 text-sm text-muted">
                  {items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-sky" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">Belum diisi — ubah melalui dashboard admin.</p>
              )}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
