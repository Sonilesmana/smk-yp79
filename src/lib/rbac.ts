export type Role =
  | "super_admin"
  | "admin_sekolah"
  | "kepala_sekolah"
  | "wakil_kepala_sekolah"
  | "guru"
  | "wali_kelas"
  | "siswa"
  | "orang_tua"
  | "operator";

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
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<Role, readonly string[]> = {
  super_admin: ALL_PERMISSIONS,
  admin_sekolah: ALL_PERMISSIONS.filter((permission) => permission !== "audit.view"),
  kepala_sekolah: executiveView,
  wakil_kepala_sekolah: [...executiveView, "schedule.view", "elearning.view"],
  guru: teacherView,
  wali_kelas: [...teacherView, "students.manage"],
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
  ],
};

export function hasPermission(role: string, permission: string): boolean {
  const permissions = ROLE_PERMISSIONS[role as Role];
  if (!permissions) return false;
  return permissions.includes(permission);
}

export function dashboardPath(role: string): string {
  const paths: Partial<Record<Role, string>> = {
    siswa: "/dashboard/siswa",
    orang_tua: "/dashboard/orang-tua",
    guru: "/dashboard/guru",
    wali_kelas: "/dashboard/guru",
    kepala_sekolah: "/dashboard/kepala-sekolah",
    wakil_kepala_sekolah: "/dashboard/kepala-sekolah",
  };
  return paths[role as Role] ?? "/dashboard/admin";
}
