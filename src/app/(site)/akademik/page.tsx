import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, Clock3, GraduationCap, LockKeyhole } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { getAcademicYears } from "@/lib/services/content";
import { queryOne } from "@/lib/db";

export const metadata: Metadata = { title: "Akademik" };
export const dynamic = "force-dynamic";

export default async function AkademikPage() {
  const years = await getAcademicYears();
  let subjectCount = 0;
  let scheduleCount = 0;
  try {
    const [subjects, schedules] = await Promise.all([
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM subjects WHERE is_active = 1"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM schedules"),
    ]);
    subjectCount = Number(subjects?.total ?? 0);
    scheduleCount = Number(schedules?.total ?? 0);
  } catch {
    // Empty state ditampilkan jika database belum diinisialisasi.
  }

  return (
    <>
      <PageHero
        eyebrow="Akademik"
        title="Informasi akademik sekolah"
        description="Gambaran umum tahun ajaran, mata pelajaran, dan jadwal pembelajaran."
      />
      <div className="container-page section space-y-10">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Mata Pelajaran Aktif", value: subjectCount, icon: ClipboardList },
            { label: "Jadwal Tersimpan", value: scheduleCount, icon: Clock3 },
            { label: "Tahun Ajaran", value: years.length, icon: CalendarDays },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="surface-card p-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-900">
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-4 text-3xl font-extrabold text-ink">{value}</p>
              <p className="mt-1 text-xs font-semibold text-muted">{label}</p>
            </div>
          ))}
        </div>

        <section className="surface-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">Tahun Ajaran</h2>
            {years.some((year) => year.is_active) && <PlaceholderBadge />}
          </div>
          {years.length > 0 ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {years.map((year) => (
                <li
                  key={year.id}
                  className="flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-3 text-sm"
                >
                  <span className="font-semibold text-ink">{year.name}</span>
                  {year.is_active ? (
                    <span className="rounded-full bg-success/10 px-2 py-1 text-[10px] font-bold text-success">
                      Aktif
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-muted">Nonaktif</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Belum ada tahun ajaran yang ditambahkan.</p>
          )}
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="surface-card p-6">
            <h2 className="text-lg font-bold text-ink">Kalender Akademik</h2>
            <p className="mt-3 text-sm leading-7 text-muted">
              Kalender akademik dapat dikelola melalui dashboard admin dan ditampilkan di sini setelah tersedia.
            </p>
          </div>
          <div className="surface-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <LockKeyhole className="h-4 w-4 text-brand-blue" /> Data Akademik Pribadi
            </h2>
            <p className="mt-3 text-sm leading-7 text-muted">
              Nilai, absensi, dan jadwal personal hanya tersedia bagi akun yang berhak melalui portal masing-masing.
            </p>
            <Link href="/login" className="mt-4 inline-flex text-sm font-bold text-brand-blue hover:text-navy-900">
              Masuk ke portal →
            </Link>
          </div>
        </section>

        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-5">
          <GraduationCap className="h-5 w-5 text-brand-blue" />
          <p className="text-sm text-muted">
            Informasi kurikulum per program keahlian tersedia pada halaman{" "}
            <Link href="/program-keahlian" className="font-bold text-brand-blue">
              Program Keahlian
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}
