"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Bell,
  BookMarked,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  DatabaseZap,
  ExternalLink,
  FileBarChart,
  GraduationCap,
  Images,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Newspaper,
  School,
  Settings2,
  ShieldCheck,
  Trophy,
  UserCog,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { hasAnyPermission, ROLE_LABELS } from "@/lib/rbac";
import { cn, initials } from "@/lib/utils";
import type { AuthUser } from "@/types";

type MenuItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  permission?: string;
  role?: string;
};

const roleDashboards: MenuItem[] = [
  { label: "Dashboard Kepala Sekolah", href: "/dashboard/kepala-sekolah", icon: Activity },
  { label: "Dashboard Guru", href: "/dashboard/guru", icon: BookOpen },
  { label: "Dashboard Siswa", href: "/dashboard/siswa", icon: GraduationCap },
  { label: "Dashboard Orang Tua", href: "/dashboard/orang-tua", icon: Users },
];

const dashboardForRole: Record<string, string> = {
  kepala_sekolah: "/dashboard/kepala-sekolah",
  wakil_kepala_sekolah: "/dashboard/kepala-sekolah",
  guru: "/dashboard/guru",
  wali_kelas: "/dashboard/guru",
  siswa: "/dashboard/siswa",
  orang_tua: "/dashboard/orang-tua",
  kurikulum: "/dashboard/guru",
  kaprog: "/dashboard/guru",
  kesiswaan: "/dashboard/koordinasi",
  bk: "/dashboard/koordinasi",
  hubin: "/dashboard/koordinasi",
  petugas_absen: "/dashboard/attendance/sesi",
};

const dataItems: MenuItem[] = [
  { label: "Tahun Ajaran", href: "/dashboard/admin/data/academic-years", icon: CalendarDays, permission: "academic.view" },
  { label: "Semester", href: "/dashboard/admin/data/semesters", icon: CalendarClock, permission: "academic.view" },
  { label: "Program Keahlian (Website)", href: "/dashboard/admin/data/programs", icon: GraduationCap, permission: "departments.view" },
  { label: "Jurusan / Kompetensi", href: "/dashboard/admin/data/departments", icon: GraduationCap, permission: "departments.view" },
  { label: "Kelas", href: "/dashboard/admin/data/classes", icon: School, permission: "classes.view" },
  { label: "Data Guru", href: "/dashboard/admin/data/teachers", icon: UserRound, permission: "teachers.view" },
  { label: "Data Siswa", href: "/dashboard/admin/data/students", icon: Users, permission: "students.view" },
  { label: "Data Orang Tua", href: "/dashboard/admin/data/parents", icon: UserRound, permission: "parents.view" },
  { label: "Mata Pelajaran", href: "/dashboard/admin/data/subjects", icon: BookOpen, permission: "academic.view" },
];

const managementItems: MenuItem[] = [
  { label: "Manajemen Pengguna", href: "/dashboard/admin/pengguna", icon: UserCog, permission: "users.view" },
  { label: "Pengaturan Website", href: "/dashboard/admin/pengaturan", icon: Settings2, permission: "settings.view" },
  { label: "Audit Log", href: "/dashboard/admin/audit", icon: ShieldCheck, permission: "audit.view" },
  { label: "Migrasi Sistem", href: "/dashboard/admin/migrasi", icon: DatabaseZap, role: "super_admin" },
];

const academicItems: MenuItem[] = [
  { label: "Jadwal Pelajaran", href: "/dashboard/admin/schedules", icon: CalendarClock, permission: "schedule.view" },
  { label: "Nilai", href: "/dashboard/admin/nilai", icon: ClipboardList, permission: "grades.view" },
  { label: "E-learning", href: "/dashboard/admin/elearning", icon: BookMarked, permission: "elearning.view" },
];

const attendanceItems: MenuItem[] = [
  { label: "Sesi Absensi", href: "/dashboard/attendance/sesi", icon: CalendarClock, permission: "attendance.view" },
  { label: "Presensi", href: "/dashboard/attendance/presensi", icon: ClipboardCheck, permission: "attendance.view" },
];

const coordinationItems: MenuItem[] = [
  { label: "Pusat Koordinasi", href: "/dashboard/koordinasi", icon: ClipboardList, permission: "coordination.view" },
];

const cmsItems: MenuItem[] = [
  { label: "Berita", href: "/dashboard/admin/cms/berita", icon: Newspaper, permission: "news.view" },
  { label: "Prestasi", href: "/dashboard/admin/cms/prestasi", icon: Trophy, permission: "achievements.view" },
  { label: "Galeri", href: "/dashboard/admin/cms/galeri", icon: Images, permission: "gallery.view" },
  { label: "Pengumuman", href: "/dashboard/admin/cms/pengumuman", icon: Megaphone, permission: "news.view" },
  { label: "PPDB Admin", href: "/dashboard/admin/ppdb", icon: ClipboardList, permission: "ppdb.view" },
];

const parentItems: MenuItem[] = [
  { label: "Data Anak", href: "/dashboard/orang-tua/anak", icon: Users, role: "orang_tua" },
];

const notificationItems: MenuItem[] = [
  { label: "Notifikasi", href: "/dashboard/notifikasi", icon: Bell },
  { label: "Kirim Notifikasi", href: "/dashboard/admin/notifikasi", icon: Megaphone, permission: "users.manage" },
];

const reportItems: MenuItem[] = [
  { label: "Laporan & Ekspor", href: "/dashboard/kepala-sekolah/laporan", icon: FileBarChart, permission: "reports.view" },
];

const accountItems: MenuItem[] = [
  { label: "Ubah Password", href: "/dashboard/ubah-password", icon: KeyRound },
];

export function DashboardShell({
  user,
  children,
}: {
  user: AuthUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const roles = user.roles?.length ? user.roles : [user.role];
  const allowed = (items: MenuItem[]) =>
    items.filter(
      (item) =>
        (!item.permission || hasAnyPermission(roles, item.permission)) &&
        (!item.role || roles.includes(item.role)),
    );
  const primaryDashboard = roles.map((role) => dashboardForRole[role]).find(Boolean);

  const sections = [
    {
      title: "Menu Utama",
      items: [
        { label: "Ringkasan", href: "/dashboard", icon: LayoutDashboard },
        ...roleDashboards.filter((item) => primaryDashboard === item.href),
      ] as MenuItem[],
    },
    { title: "Data Master", items: allowed(dataItems) },
    { title: "Akademik", items: allowed(academicItems) },
    { title: "Absensi", items: allowed(attendanceItems) },
    { title: "Koordinasi", items: allowed(coordinationItems) },
    { title: "Konten & PPDB", items: allowed(cmsItems) },
    { title: "Portal Orang Tua", items: allowed(parentItems) },
    { title: "Laporan", items: allowed(reportItems) },
    { title: "Administrasi", items: allowed(managementItems) },
    { title: "Notifikasi", items: allowed(notificationItems) },
    { title: "Akun", items: accountItems },
  ].filter((section) => section.items.length > 0);

  const allItems = sections.flatMap((section) => section.items);
  const current = allItems.find((item) => item.href === pathname);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[256px_1fr]">
      {open && (
        <button
          type="button"
          aria-label="Tutup menu"
          className="fixed inset-0 z-40 bg-navy-950/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col bg-navy-950 text-white transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Logo schoolName="SMK YP 79" compact inverse />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10 lg:hidden"
            aria-label="Tutup sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Navigasi dashboard">
          {sections.map((section) => (
            <div key={section.title} className="pb-2">
              <p className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
                {section.title}
              </p>
              {section.items.map(({ label, href, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                      active
                        ? "bg-white text-navy-900 shadow-soft"
                        : "text-white/65 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}

          <div className="pt-2">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
              Lainnya
            </p>
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <ExternalLink className="h-4 w-4" /> Lihat Website
            </Link>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-sky text-xs font-extrabold text-navy-950">
              {initials(user.full_name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{user.full_name}</p>
              <p className="truncate text-[10px] text-white/50">
                {roles
                  .map((role) => ROLE_LABELS[role as keyof typeof ROLE_LABELS] || role)
                  .join(" · ")}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white px-5 sm:px-8">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-line text-navy-900 lg:hidden"
            aria-label="Buka menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">{current?.label || "Dashboard"}</p>
            <p className="hidden text-[11px] text-muted sm:block">
              SMK YP 79 Majalaya · Sistem Manajemen Sekolah
            </p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-success/10 px-3 py-1.5 text-[11px] font-bold text-success sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> Online
          </span>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted transition hover:border-danger/30 hover:text-danger disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </header>

        <main className="min-w-0 flex-1 p-5 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
