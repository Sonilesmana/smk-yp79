export type Role =
  | "super_admin"
  | "admin_sekolah"
  | "kepala_sekolah"
  | "wakil_kepala_sekolah"
  | "guru"
  | "wali_kelas"
  | "siswa"
  | "orang_tua"
  | "operator"
  | "kurikulum"
  | "kesiswaan"
  | "bk"
  | "hubin"
  | "petugas_absen"
  | "kaprog";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin_sekolah: "Admin Sekolah",
  kepala_sekolah: "Kepala Sekolah",
  wakil_kepala_sekolah: "Wakil Kepala Sekolah",
  guru: "Guru",
  wali_kelas: "Wali Kelas",
  siswa: "Siswa",
  orang_tua: "Orang Tua",
  operator: "Operator Administrasi",
  kurikulum: "Kurikulum",
  kesiswaan: "Kesiswaan",
  bk: "Bimbingan & Konseling",
  hubin: "Hubungan Industri",
  petugas_absen: "Petugas Absen",
  kaprog: "Kaprog (TKJ/TJKT, TSM, AKL)",
};

export const ROLES = Object.keys(ROLE_LABELS) as Role[];

const executiveView = [
  "dashboard.view",
  "students.view",
  "teachers.view",
  "classes.view",
  "departments.view",
  "academic.view",
  "attendance.view",
  "grades.view",
  "achievements.view",
  "news.view",
  "ppdb.view",
  "reports.view",
  "reports.export",
  "coordination.view",
  "workflow.view",
  "workflow.approve",
  "workplan.view",
];

const teacherView = [
  "dashboard.view",
  "students.view",
  "classes.view",
  "academic.view",
  "schedule.view",
  "attendance.view",
  "attendance.manage",
  "grades.view",
  "grades.manage",
  "elearning.view",
  "elearning.manage",
  "news.view",
  "coordination.view",
];

export const ALL_PERMISSIONS = [
  "dashboard.view",
  "users.view",
  "users.manage",
  "students.view",
  "students.manage",
  "teachers.view",
  "teachers.manage",
  "parents.view",
  "parents.manage",
  "classes.view",
  "classes.manage",
  "departments.view",
  "departments.manage",
  "academic.view",
  "academic.manage",
  "schedule.view",
  "schedule.manage",
  "attendance.view",
  "attendance.manage",
  "grades.view",
  "grades.manage",
  "elearning.view",
  "elearning.manage",
  "ppdb.view",
  "ppdb.manage",
  "news.view",
  "news.manage",
  "gallery.view",
  "gallery.manage",
  "achievements.view",
  "achievements.manage",
  "reports.view",
  "reports.export",
  "settings.view",
  "settings.manage",
  "audit.view",
  "coordination.view",
  "coordination.manage",
  "workflow.view",
  "workflow.manage",
  "workflow.approve",
  "workplan.view",
  "workplan.manage",
  "discipline.view",
  "discipline.manage",
  "referral.view",
  "referral.manage",
  "counseling.view",
  "counseling.manage",
  "industry.view",
  "industry.manage",
  "internship.view",
  "internship.manage",
  "alumni.view",
  "alumni.manage",
  "inventory.view",
  "inventory.manage",
  "letters.view",
  "letters.manage",
  "documents.view",
  "documents.manage",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly string[]> = {
  super_admin: ALL_PERMISSIONS,
  admin_sekolah: ALL_PERMISSIONS.filter((permission) => permission !== "audit.view"),
  kepala_sekolah: executiveView,
  wakil_kepala_sekolah: [
    ...executiveView,
    "schedule.view",
    "elearning.view",
    "coordination.manage",
    "workflow.manage",
    "workplan.manage",
    "letters.view",
  ],
  guru: teacherView,
  wali_kelas: [
    ...teacherView,
    "students.manage",
    "parents.view",
    "discipline.view",
    "achievements.view",
    "referral.manage",
    "coordination.manage",
  ],
  siswa: [
    "dashboard.view",
    "academic.view",
    "schedule.view",
    "attendance.view",
    "grades.view",
    "elearning.view",
    "elearning.manage",
  ],
  orang_tua: ["dashboard.view", "attendance.view", "grades.view", "academic.view"],
  operator: [
    "dashboard.view",
    "students.view",
    "students.manage",
    "teachers.view",
    "teachers.manage",
    "parents.view",
    "parents.manage",
    "classes.view",
    "classes.manage",
    "departments.view",
    "ppdb.view",
    "ppdb.manage",
    "news.view",
    "news.manage",
    "gallery.view",
    "gallery.manage",
    "academic.view",
    "documents.view",
    "documents.manage",
    "letters.view",
    "letters.manage",
  ],
  kurikulum: [
    "dashboard.view",
    "students.view",
    "teachers.view",
    "classes.view",
    "academic.view",
    "academic.manage",
    "schedule.view",
    "schedule.manage",
    "grades.view",
    "elearning.view",
    "elearning.manage",
    "news.view",
    "reports.view",
    "coordination.view",
    "coordination.manage",
    "workplan.view",
    "workplan.manage",
  ],
  kesiswaan: [
    "dashboard.view",
    "students.view",
    "classes.view",
    "attendance.view",
    "achievements.view",
    "achievements.manage",
    "discipline.view",
    "discipline.manage",
    "news.view",
    "reports.view",
    "coordination.view",
    "coordination.manage",
    "referral.view",
  ],
  bk: [
    "dashboard.view",
    "students.view",
    "parents.view",
    "referral.view",
    "referral.manage",
    "counseling.view",
    "counseling.manage",
    "coordination.view",
    "coordination.manage",
    "reports.view",
  ],
  hubin: [
    "dashboard.view",
    "students.view",
    "departments.view",
    "industry.view",
    "industry.manage",
    "internship.view",
    "internship.manage",
    "alumni.view",
    "alumni.manage",
    "workplan.view",
    "reports.view",
    "coordination.view",
    "coordination.manage",
  ],
  petugas_absen: [
    "dashboard.view",
    "students.view",
    "classes.view",
    "academic.view",
    "attendance.view",
    "attendance.manage",
    "discipline.view",
    "coordination.view",
  ],
  kaprog: [
    "dashboard.view",
    "students.view",
    "teachers.view",
    "classes.view",
    "departments.view",
    "academic.view",
    "schedule.view",
    "grades.view",
    "elearning.view",
    "internship.view",
    "inventory.view",
    "inventory.manage",
    "workplan.view",
    "workplan.manage",
    "reports.view",
    "coordination.view",
    "coordination.manage",
  ],
};

export function hasPermission(role: string, permission: string): boolean {
  const permissions = ROLE_PERMISSIONS[role as Role];
  if (!permissions) return false;
  return permissions.includes(permission);
}

/** Satu pengguna dapat memiliki beberapa peran; permission digabung. */
export function hasAnyPermission(roles: string[], permission: string): boolean {
  return roles.some((role) => hasPermission(role, permission));
}

export function hasAnyRole(roles: string[], expected: string[]): boolean {
  return roles.some((role) => expected.includes(role));
}

export function dashboardPath(role: string): string {
  const paths: Partial<Record<Role, string>> = {
    siswa: "/dashboard/siswa",
    orang_tua: "/dashboard/orang-tua",
    guru: "/dashboard/guru",
    wali_kelas: "/dashboard/guru",
    kepala_sekolah: "/dashboard/kepala-sekolah",
    wakil_kepala_sekolah: "/dashboard/kepala-sekolah",
    kurikulum: "/dashboard/guru",
    kaprog: "/dashboard/guru",
    kesiswaan: "/dashboard/koordinasi",
    bk: "/dashboard/koordinasi",
    hubin: "/dashboard/koordinasi",
    petugas_absen: "/dashboard/attendance/sesi",
  };
  return paths[role as Role] ?? "/dashboard/admin";
}
