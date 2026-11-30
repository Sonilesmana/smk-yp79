import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  ShieldAlert,
  UserRound,
  Users,
} from "lucide-react";
import { PageTitle } from "@/components/dashboard/PageTitle";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { dashboardPath, ROLE_LABELS } from "@/lib/rbac";
import { getDashboardStats } from "@/lib/services/content";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardHome({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { error } = await searchParams;
  const stats = await getDashboardStats();

  let activities: { id: string; action: string; module: string; detail: string | null; created_at: string }[] = [];
  let announcements: { id: string; title: string; content: string; priority: string }[] = [];
  try {
    const [logs, notes] = await Promise.all([
      queryAll<typeof activities[number]>(
        "SELECT id, action, module, detail, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 5",
      ),
      queryAll<typeof announcements[number]>(
        `SELECT id, title, content, priority FROM announcements
          WHERE is_published = 1
            AND (start_at IS NULL OR start_at <= datetime('now'))
            AND (end_at IS NULL OR end_at >= datetime('now'))
          ORDER BY created_at DESC LIMIT 3`,
      ),
    ]);
    activities = logs;
    announcements = notes;
  } catch {
    // Database belum diinisialisasi.
  }

  const isAdminLike = ["super_admin", "admin_sekolah", "kepala_sekolah", "wakil_kepala_sekolah"].includes(user.role);

  return (
    <>
      <PageTitle
        title={`Halo, ${user.full_name}`}
        description={`Anda masuk sebagai ${ROLE_LABELS[user.role as keyof typeof ROLE_LABELS] || user.role}. Berikut ringkasan sistem.`}
      />

      {error === "forbidden" && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          Anda tidak memiliki hak akses untuk halaman tersebut.
        </div>
      )}

      {Boolean(user.must_change_password) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/25 bg-warning/5 p-4 text-sm text-warning">
          <span>Anda masih menggunakan password awal. Segera ubah untuk keamanan akun.</span>
          <Link href="/dashboard/ubah-password" className="font-bold underline">
            Ubah sekarang →
          </Link>
        </div>
      )}

      {isAdminLike ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total Siswa" value={stats.students} icon={GraduationCap} hint="Data aktif di database" />
            <StatCard label="Total Guru" value={stats.teachers} icon={UserRound} hint="Guru berstatus aktif" />
            <StatCard label="Total Kelas" value={stats.classes} icon={BookOpen} hint="Kelas aktif tahun ajaran" />
            <StatCard label="Total Pengguna" value={stats.users} icon={Users} hint="Akun aktif" />
          </div>

          <section className="surface-card mt-6 p-6">
            <h2 className="text-sm font-bold text-ink">Langkah awal sebelum sistem dipakai</h2>
            <ol className="mt-4 grid gap-3 text-sm text-muted sm:grid-cols-2 xl:grid-cols-3">
              {[
                { label: "Ubah password admin", href: "/dashboard/ubah-password" },
                { label: "Isi identitas & konten website", href: "/dashboard/admin/pengaturan" },
                { label: "Isi tahun ajaran aktif", href: "/dashboard/admin/data/academic-years" },
                { label: "Lengkapi program keahlian di website", href: "/dashboard/admin/data/programs" },
                { label: "Impor guru, siswa, dan kelas", href: "/dashboard/admin/data/teachers" },
                { label: "Publikasikan berita & prestasi", href: "/dashboard/admin/cms/berita" },
              ].map((step, index) => (
                <li key={step.href} className="rounded-xl border border-line bg-canvas p-4">
                  <Link href={step.href} className="flex items-start gap-3 transition hover:text-brand-blue">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-navy-900 text-[11px] font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="font-semibold">{step.label}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <section className="surface-card p-6">
              <h2 className="text-sm font-bold text-ink">Aktivitas Terbaru</h2>
              {activities.length > 0 ? (
                <ul className="mt-4 divide-y divide-line">
                  {activities.map((log) => (
                    <li key={log.id} className="flex items-start justify-between gap-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{log.action.replace(/_/g, " ")}</p>
                        <p className="text-xs text-muted">
                          Modul {log.module}
                          {log.detail ? ` · ${log.detail}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">{formatDate(log.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4">
                  <EmptyState title="Belum ada aktivitas" description="Aktivitas login dan perubahan data akan tampil di sini." />
                </div>
              )}
            </section>

            <section className="surface-card p-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Bell className="h-4 w-4 text-brand-blue" /> Pengumuman
              </h2>
              {announcements.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {announcements.map((note) => (
                    <li key={note.id} className="rounded-xl border border-line bg-canvas p-4">
                      <p className="text-sm font-bold text-ink">{note.title}</p>
                      <p className="mt-1 text-xs leading-6 text-muted">{note.content}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm leading-7 text-muted">
                  Belum ada pengumuman aktif. Pengumuman dapat dibuat melalui modul CMS.
                </p>
              )}
            </section>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="Kehadiran Hari Ini" value={stats.presentToday} icon={Users} hint="Dari catatan absensi tervalidasi" />
            <StatCard label="Pendaftar PPDB" value={stats.ppdb} icon={LayoutDashboard} hint="Seluruh status pendaftaran" />
            <StatCard label="Berita Terbit" value={stats.news} icon={Bell} hint="Konten publik" />
          </div>
        </>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { label: "Dashboard Guru", href: "/dashboard/guru", icon: BookOpen, text: "Jadwal mengajar, presensi kelas, dan nilai.", roles: ["guru", "wali_kelas"] },
            { label: "Dashboard Siswa", href: "/dashboard/siswa", icon: GraduationCap, text: "Materi, tugas, nilai, dan kehadiran.", roles: ["siswa"] },
            { label: "Dashboard Orang Tua", href: "/dashboard/orang-tua", icon: Users, text: "Pantau perkembangan belajar anak.", roles: ["orang_tua"] },
            { label: "Dashboard Kepala Sekolah", href: "/dashboard/kepala-sekolah", icon: LayoutDashboard, text: "Statistik dan laporan sekolah.", roles: ["kepala_sekolah", "wakil_kepala_sekolah"] },
          ]
            .filter((card) => card.roles.includes(user.role) || dashboardPath(user.role) === card.href)
            .map(({ label, href, icon: Icon, text }) => (
            <Link key={href} href={href} className="surface-card group p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-900">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 flex items-center gap-1.5 text-sm font-bold text-ink">
                {label} <ArrowUpRight className="h-4 w-4 text-brand-blue transition group-hover:translate-x-0.5" />
              </h2>
              <p className="mt-1.5 text-sm text-muted">{text}</p>
            </Link>
          ))}
        </div>
      )}

      <p className="mt-8 text-xs text-muted">
        Modul administrasi, akademik, absensi QR, e-learning, dan PPDB dibangun bertahap pada tahap berikutnya.
      </p>
    </>
  );
}
