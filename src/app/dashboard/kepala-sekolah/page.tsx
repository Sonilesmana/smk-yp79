import Link from "next/link";
import { Award, FileBarChart, GraduationCap, School, Users } from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { StatCard } from "@/components/dashboard/StatCard";
import { requireAnyRole } from "@/lib/auth";
import { getDashboardStats } from "@/lib/services/content";

export const dynamic = "force-dynamic";

export default async function KepalaSekolahDashboard() {
  await requireAnyRole(["kepala_sekolah", "wakil_kepala_sekolah", "super_admin", "admin_sekolah"]);
  const stats = await getDashboardStats();

  return (
    <>
      <PageTitle
        title="Dashboard Kepala Sekolah"
        description="Ringkasan kondisi sekolah berdasarkan data aktual di database."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Siswa" value={stats.students} icon={GraduationCap} />
        <StatCard label="Guru" value={stats.teachers} icon={Users} />
        <StatCard label="Kelas" value={stats.classes} icon={School} />
        <StatCard label="Prestasi" value={stats.achievements} icon={Award} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="surface-card p-6">
          <h2 className="text-sm font-bold text-ink">Kehadiran</h2>
          <p className="mt-3 text-3xl font-extrabold text-ink">{stats.presentToday}</p>
          <p className="mt-1 text-xs text-muted">Siswa hadir/terlambat tercatat hari ini.</p>
        </section>
        <section className="surface-card p-6">
          <h2 className="text-sm font-bold text-ink">PPDB</h2>
          <p className="mt-3 text-3xl font-extrabold text-ink">{stats.ppdb}</p>
          <p className="mt-1 text-xs text-muted">Pendaftar masuk yang perlu diproses.</p>
        </section>
      </div>
      <div className="mt-6 surface-card p-6">
        <h2 className="text-sm font-bold text-ink">Laporan & Grafik</h2>
        <p className="mt-2 text-sm leading-7 text-muted">
          Lihat ringkasan kehadiran, PPDB, dan nilai, lalu ekspor data ke Excel atau PDF melalui Pusat Laporan.
        </p>
        <Link href="/dashboard/kepala-sekolah/laporan" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-brand-blue">
          <FileBarChart className="h-4 w-4" /> Buka Laporan & Grafik →
        </Link>
      </div>
    </>
  );
}
