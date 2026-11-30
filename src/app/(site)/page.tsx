import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  GraduationCap,
  Layers3,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { AchievementCard, NewsCard, ProgramCard } from "@/components/site/Cards";
import { GalleryGrid } from "@/components/site/GalleryGrid";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { SectionHeading } from "@/components/site/SectionHeading";
import {
  getAchievements,
  getDashboardStats,
  getGalleries,
  getPrograms,
  getPublishedNews,
  getSetting,
  getSettings,
} from "@/lib/services/content";
import { parseList } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, programs, news, achievements, galleries, stats] = await Promise.all([
    getSettings(),
    getPrograms(),
    getPublishedNews(3),
    getAchievements(3),
    getGalleries(),
    getDashboardStats(),
  ]);

  const value = (key: string, fallback = "") => settings[key]?.value || fallback;
  const schoolName = value("school_name", "SMK YP 79 Majalaya");
  const photos = galleries.flatMap((album) => album.images ?? []).slice(0, 4);
  const strengths = [
    { icon: Layers3, title: "Pembelajaran Praktik", text: "Fokus pada kompetensi dan proyek nyata." },
    { icon: ShieldCheck, title: "Lingkungan Aman", text: "Tata kelola sekolah yang tertib dan transparan." },
    { icon: Sparkles, title: "Sekolah Digital", text: "Administrasi dan pembelajaran terhubung dalam satu sistem." },
  ];

  const statItems = [
    { label: "Siswa", value: stats.students, icon: Users },
    { label: "Guru", value: stats.teachers, icon: GraduationCap },
    { label: "Program Keahlian", value: stats.programs, icon: BookOpenCheck },
    { label: "Prestasi", value: stats.achievements, icon: Award },
  ];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F8FBFF] to-canvas">
        <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-brand-sky/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-40 h-96 w-96 rounded-full bg-brand-blue/10 blur-3xl" />
        <div className="container-page relative grid items-center gap-12 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div className="animate-fade-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-blue/15 bg-brand-blue/5 px-3.5 py-1.5 text-xs font-bold text-brand-blue">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
              Website Resmi Sekolah
            </div>
            <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.12] tracking-tight text-ink sm:text-5xl lg:text-[58px]">
              {schoolName}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-lg font-bold text-navy-900 sm:text-xl">
                {value("tagline", "Tagline belum diisi.")}
              </p>
              <PlaceholderBadge show={Boolean(settings.tagline?.is_placeholder)} />
            </div>
            <p className="mt-4 max-w-xl text-sm leading-8 text-muted sm:text-base">
              {value("short_description", "Deskripsi singkat sekolah belum diisi.")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/profil" className="btn-primary">
                Jelajahi Sekolah <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/ppdb" className="btn-outline">
                Daftar PPDB <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold text-muted">
              <span className="inline-flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-brand-blue" /> Pendaftaran online
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success" /> Data terintegrasi
              </span>
            </div>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="absolute -inset-4 rounded-[40px] bg-gradient-to-br from-brand-sky/20 to-brand-blue/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-3xl border border-line bg-white shadow-lift">
              <Image
                src={value("hero_image_url", "/illustrations/hero-school.svg")}
                alt="Ilustrasi gedung dan kegiatan belajar sekolah"
                width={1200}
                height={900}
                unoptimized
                priority
                className="h-auto w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -left-4 hidden animate-float-slow rounded-2xl border border-line bg-white p-4 shadow-lift sm:block">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-success/10 text-success">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-ink">Lulusan Siap Kerja</p>
                  <p className="text-[11px] text-muted">Pembelajaran berbasis kompetensi</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATISTIK */}
      <section className="container-page -mt-2 pb-4">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {statItems.map(({ label, value: number, icon: Icon }) => (
            <div key={label} className="surface-card p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-900">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wide text-muted">Live</span>
              </div>
              <p className="mt-4 text-3xl font-extrabold tracking-tight text-ink">{number}</p>
              <p className="mt-1 text-xs font-semibold text-muted">{label}</p>
            </div>
          ))}
        </div>
        {(stats.students === 0 || stats.teachers === 0) && (
          <p className="mt-3 text-center text-xs text-muted">
            Angka siswa dan guru akan terisi setelah data diimpor melalui dashboard admin.
          </p>
        )}
      </section>

      {/* PROFIL SINGKAT */}
      <section className="section container-page">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Tentang Kami"
              title="Profil singkat sekolah"
              description={value("history", "Sejarah sekolah belum diisi.")}
              href="/profil"
              linkLabel="Profil lengkap"
            />
            <PlaceholderBadge show={Boolean(settings.history?.is_placeholder)} />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">Visi</p>
                <p className="mt-2 text-sm leading-7 text-muted">{value("vision", "Visi belum diisi.")}</p>
              </div>
              <div className="rounded-2xl border border-line bg-white p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">Misi</p>
                <p className="mt-2 text-sm leading-7 text-muted">{value("mission", "Misi belum diisi.")}</p>
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {strengths.map(({ icon: Icon, title, text }) => (
              <div key={title} className="surface-card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-blue/10 text-brand-blue">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{text}</p>
              </div>
            ))}
            <div className="surface-card bg-navy-900 p-6 text-white sm:col-span-2">
              <p className="text-sm font-bold">Satu sistem untuk seluruh sekolah</p>
              <p className="mt-2 text-sm leading-7 text-white/70">
                Data siswa, absensi, nilai, pembelajaran, dan PPDB saling terhubung melalui satu backend terpusat.
              </p>
              <Link href="/login" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-sky">
                Masuk ke portal sekolah <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PROGRAM KEAHLIAN */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow="Program Keahlian"
            title="Jalur belajar sesuai minat dan bakat"
            description="Pilih program keahlian untuk mengembangkan kompetensi dan persiapan dunia kerja."
            href="/program-keahlian"
          />
          {programs.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {programs.slice(0, 3).map((program) => (
                <ProgramCard key={program.id} program={program} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-line bg-canvas p-8 text-center text-sm text-muted">
              Belum ada program keahlian yang dipublikasikan.
            </p>
          )}
        </div>
      </section>

      {/* BERITA */}
      <section className="section container-page">
        <SectionHeading
          eyebrow="Kabar Sekolah"
          title="Berita terbaru"
          description="Informasi dan kegiatan terkini di lingkungan sekolah."
          href="/berita"
        />
        {news.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {news.map((item) => (
              <NewsCard key={item.id} news={item} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">
            Belum ada berita yang dipublikasikan.
          </p>
        )}
      </section>

      {/* PRESTASI + GALERI */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <SectionHeading
              eyebrow="Prestasi"
              title="Karya dan penghargaan"
              description="Apresiasi atas dedikasi siswa, guru, dan sekolah."
              href="/prestasi"
            />
            {achievements.length > 0 ? (
              <div className="space-y-3">
                {achievements.map((item) => (
                  <AchievementCard key={item.id} achievement={item} />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-line bg-canvas p-6 text-center text-sm text-muted">
                Belum ada prestasi yang dicatat.
              </p>
            )}
          </div>
          <div>
            <SectionHeading
              eyebrow="Galeri"
              title="Momen di balik layar"
              description="Dokumentasi kegiatan belajar dan mengajar."
              href="/galeri"
              linkLabel="Lihat galeri"
            />
            {photos.length > 0 ? (
              <GalleryGrid images={photos} />
            ) : (
              <p className="rounded-2xl border border-dashed border-line bg-canvas p-8 text-center text-sm text-muted">
                Belum ada foto kegiatan.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* PPDB CTA */}
      <section className="section container-page">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 text-white sm:px-12 sm:py-14">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-sky/20 blur-3xl" />
          <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-sky">PPDB Online</p>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                Siap bergabung dengan {schoolName}?
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/70">
                {value("ppdb_schedule", "Jadwal PPDB belum diisi.")}
              </p>
            </div>
            <Link href="/ppdb" className="btn bg-white text-navy-900 hover:bg-brand-sky">
              Daftar Sekarang <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
