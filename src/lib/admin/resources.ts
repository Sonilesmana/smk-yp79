/**
 * Registry data master Tahap 2.
 * Satu definisi dipakai untuk halaman, validasi, CRUD, import, dan export Excel.
 * Identitas tabel/kolom hanya berasal dari file ini (bukan input user), aman untuk SQL.
 */

export type FieldKind =
  | "text"
  | "email"
  | "tel"
  | "number"
  | "date"
  | "select"
  | "textarea"
  | "list"
  | "boolean";

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  /** Resource lain yang menyediakan pilihan select. */
  reference?: string;
  /** Simpan NULL (bukan string kosong) saat kosong — untuk kolom UNIQUE. */
  emptyAsNull?: boolean;
  maxLength?: number;
}

export interface ListColumn {
  key: string;
  label: string;
}

export interface ResourceDef {
  key: string;
  label: string;
  singular: string;
  table: string;
  alias: string;
  viewPermission: string;
  managePermission: string;
  fields: FieldDef[];
  selectSql: string;
  fromSql: string;
  softFilter?: string;
  /** Filter tanpa alias untuk query export. */
  exportFilter?: string;
  listColumns: ListColumn[];
  searchColumns: string[];
  orderBy: string;
  /** Urutan untuk query export yang tidak memakai JOIN/alias. */
  exportOrderBy: string;
  softDelete: boolean;
  hasUpdatedAt: boolean;
  supportsAccounts?: boolean;
  hasQr?: boolean;
}

const STATUS_SISWA = [
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
  { value: "graduated", label: "Lulus" },
  { value: "transferred", label: "Pindah" },
];

const STATUS_KERJA = [
  { value: "PNS", label: "PNS" },
  { value: "GTY", label: "GTY" },
  { value: "Honorer", label: "Honorer" },
  { value: "Kontrak", label: "Kontrak" },
];

export const RESOURCES: ResourceDef[] = [
  {
    key: "academic-years",
    label: "Tahun Ajaran",
    singular: "Tahun Ajaran",
    table: "academic_years",
    alias: "ay",
    viewPermission: "academic.view",
    managePermission: "academic.manage",
    fields: [
      { key: "name", label: "Nama Tahun Ajaran", kind: "text", required: true, maxLength: 40, help: "Contoh: 2026/2027" },
      { key: "start_date", label: "Tanggal Mulai", kind: "date" },
      { key: "end_date", label: "Tanggal Selesai", kind: "date" },
      { key: "is_active", label: "Tahun Ajaran Aktif", kind: "boolean" },
    ],
    selectSql: "SELECT ay.id, ay.name, ay.start_date, ay.end_date, ay.is_active",
    fromSql: "FROM academic_years ay",
    listColumns: [
      { key: "name", label: "Tahun Ajaran" },
      { key: "start_date", label: "Mulai" },
      { key: "end_date", label: "Selesai" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["ay.name"],
    orderBy: "ay.name DESC",
    exportOrderBy: "name DESC",
    softDelete: false,
    hasUpdatedAt: false,
  },
  {
    key: "semesters",
    label: "Semester",
    singular: "Semester",
    table: "semesters",
    alias: "s",
    viewPermission: "academic.view",
    managePermission: "academic.manage",
    fields: [
      { key: "academic_year_id", label: "Tahun Ajaran", kind: "select", reference: "academic-years", required: true },
      { key: "term", label: "Semester", kind: "select", required: true, options: [{ value: "1", label: "Ganjil" }, { value: "2", label: "Genap" }] },
      { key: "name", label: "Nama", kind: "text", required: true, maxLength: 80 },
      { key: "start_date", label: "Tanggal Mulai", kind: "date" },
      { key: "end_date", label: "Tanggal Selesai", kind: "date" },
      { key: "is_active", label: "Semester Aktif", kind: "boolean" },
    ],
    selectSql: "SELECT s.id, s.name, s.term, s.start_date, s.end_date, s.is_active, ay.name AS academic_year_name",
    fromSql: "FROM semesters s JOIN academic_years ay ON ay.id = s.academic_year_id",
    listColumns: [
      { key: "name", label: "Nama" },
      { key: "academic_year_name", label: "Tahun Ajaran" },
      { key: "term", label: "Semester" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["s.name", "ay.name"],
    orderBy: "ay.name DESC, s.term DESC",
    exportOrderBy: "name",
    softDelete: false,
    hasUpdatedAt: false,
  },
  {
    key: "departments",
    label: "Program Keahlian",
    singular: "Program Keahlian",
    table: "departments",
    alias: "d",
    viewPermission: "departments.view",
    managePermission: "departments.manage",
    fields: [
      { key: "code", label: "Kode", kind: "text", required: true, maxLength: 20 },
      { key: "name", label: "Nama Program", kind: "text", required: true, maxLength: 120 },
      { key: "description", label: "Deskripsi", kind: "textarea" },
      { key: "head_name", label: "Kepala Program", kind: "text" },
      { key: "image_url", label: "URL Gambar", kind: "text" },
      { key: "sort_order", label: "Urutan", kind: "number" },
      { key: "is_active", label: "Aktif", kind: "boolean" },
    ],
    selectSql: "SELECT d.id, d.code, d.name, d.head_name, d.sort_order, d.is_active",
    fromSql: "FROM departments d",
    listColumns: [
      { key: "code", label: "Kode" },
      { key: "name", label: "Program" },
      { key: "head_name", label: "Kepala Program" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["d.code", "d.name", "d.head_name"],
    orderBy: "d.sort_order, d.name",
    exportOrderBy: "sort_order, name",
    softDelete: false,
    hasUpdatedAt: true,
  },
  {
    key: "programs",
    label: "Program Keahlian (Publik)",
    singular: "Program Keahlian",
    table: "programs",
    alias: "p",
    viewPermission: "departments.view",
    managePermission: "departments.manage",
    fields: [
      { key: "slug", label: "Slug", kind: "text", required: true, maxLength: 180, help: "Contoh: teknik-komputer-dan-jaringan" },
      { key: "name", label: "Nama Program", kind: "text", required: true, maxLength: 160 },
      { key: "description", label: "Deskripsi Singkat", kind: "textarea", maxLength: 1000 },
      { key: "image_url", label: "URL Gambar", kind: "text", maxLength: 500 },
      { key: "competencies", label: "Kompetensi", kind: "list", help: "Satu item per baris atau dipisah koma." },
      { key: "curriculum", label: "Materi Kurikulum", kind: "list", help: "Satu item per baris atau dipisah koma." },
      { key: "facilities", label: "Fasilitas", kind: "list", help: "Satu item per baris atau dipisah koma." },
      { key: "projects", label: "Proyek Praktik", kind: "list", help: "Satu item per baris atau dipisah koma." },
      { key: "careers", label: "Prospek Karier", kind: "list", help: "Satu item per baris atau dipisah koma." },
      { key: "certification", label: "Sertifikasi", kind: "list", help: "Satu item per baris atau dipisah koma." },
      { key: "is_active", label: "Tampilkan di website", kind: "boolean" },
      { key: "sort_order", label: "Urutan", kind: "number" },
    ],
    selectSql: "SELECT p.id, p.slug, p.name, p.description, p.image_url, p.is_active, p.sort_order",
    fromSql: "FROM programs p",
    listColumns: [
      { key: "slug", label: "Slug" },
      { key: "name", label: "Program" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["p.slug", "p.name", "p.description"],
    orderBy: "p.sort_order, p.name",
    exportOrderBy: "sort_order, name",
    softDelete: false,
    hasUpdatedAt: true,
  },
  {
    key: "classes",
    label: "Kelas",
    singular: "Kelas",
    table: "classes",
    alias: "c",
    viewPermission: "classes.view",
    managePermission: "classes.manage",
    fields: [
      { key: "name", label: "Nama Kelas", kind: "text", required: true, maxLength: 40, help: "Contoh: X TJKT 1" },
      { key: "grade_level", label: "Tingkat", kind: "number", required: true, help: "10, 11, atau 12" },
      { key: "department_id", label: "Program Keahlian", kind: "select", reference: "departments" },
      { key: "academic_year_id", label: "Tahun Ajaran", kind: "select", reference: "academic-years" },
      { key: "homeroom_teacher_id", label: "Wali Kelas", kind: "select", reference: "teachers" },
      { key: "room", label: "Ruang", kind: "text" },
      { key: "capacity", label: "Kapasitas", kind: "number" },
      { key: "is_active", label: "Aktif", kind: "boolean" },
    ],
    selectSql: `SELECT c.id, c.name, c.grade_level, c.room, c.capacity, c.is_active,
                       d.name AS department_name, ay.name AS academic_year_name,
                       t.full_name AS homeroom_name`,
    fromSql: `FROM classes c
              LEFT JOIN departments d ON d.id = c.department_id
              LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
              LEFT JOIN teachers t ON t.id = c.homeroom_teacher_id`,
    listColumns: [
      { key: "name", label: "Kelas" },
      { key: "department_name", label: "Program" },
      { key: "academic_year_name", label: "Tahun Ajaran" },
      { key: "homeroom_name", label: "Wali Kelas" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["c.name", "d.name", "t.full_name"],
    orderBy: "c.grade_level, c.name",
    exportOrderBy: "grade_level, name",
    softDelete: false,
    hasUpdatedAt: false,
  },
  {
    key: "teachers",
    label: "Data Guru",
    singular: "Guru",
    table: "teachers",
    alias: "t",
    viewPermission: "teachers.view",
    managePermission: "teachers.manage",
    fields: [
      { key: "nip", label: "NIP", kind: "text", emptyAsNull: true },
      { key: "full_name", label: "Nama Lengkap", kind: "text", required: true, maxLength: 120 },
      { key: "email", label: "Email", kind: "email", emptyAsNull: true },
      { key: "phone", label: "Telepon", kind: "tel" },
      { key: "address", label: "Alamat", kind: "textarea" },
      { key: "position", label: "Jabatan", kind: "text" },
      { key: "employment_status", label: "Status Kepegawaian", kind: "select", options: STATUS_KERJA },
      { key: "is_active", label: "Aktif", kind: "boolean" },
    ],
    selectSql: `SELECT t.id, t.nip, t.full_name, t.email, t.phone, t.position,
                       t.is_active, u.username AS account_username`,
    fromSql: "FROM teachers t LEFT JOIN users u ON u.id = t.user_id",
    softFilter: "t.deleted_at IS NULL",
    exportFilter: "deleted_at IS NULL",
    listColumns: [
      { key: "full_name", label: "Nama" },
      { key: "nip", label: "NIP" },
      { key: "position", label: "Jabatan" },
      { key: "account_username", label: "Akun" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["t.full_name", "t.nip", "t.email"],
    orderBy: "t.full_name",
    exportOrderBy: "full_name",
    softDelete: true,
    hasUpdatedAt: true,
    supportsAccounts: true,
  },
  {
    key: "students",
    label: "Data Siswa",
    singular: "Siswa",
    table: "students",
    alias: "s",
    viewPermission: "students.view",
    managePermission: "students.manage",
    fields: [
      { key: "nis", label: "NIS", kind: "text", required: true, maxLength: 30 },
      { key: "nisn", label: "NISN", kind: "text", emptyAsNull: true, maxLength: 20 },
      { key: "full_name", label: "Nama Lengkap", kind: "text", required: true, maxLength: 120 },
      { key: "gender", label: "Jenis Kelamin", kind: "select", required: true, options: [{ value: "L", label: "Laki-laki" }, { value: "P", label: "Perempuan" }] },
      { key: "birth_place", label: "Tempat Lahir", kind: "text" },
      { key: "birth_date", label: "Tanggal Lahir", kind: "date" },
      { key: "address", label: "Alamat", kind: "textarea" },
      { key: "phone", label: "Telepon", kind: "tel" },
      { key: "email", label: "Email", kind: "email", emptyAsNull: true },
      { key: "department_id", label: "Program Keahlian", kind: "select", reference: "departments" },
      { key: "class_id", label: "Kelas", kind: "select", reference: "classes" },
      { key: "academic_year_id", label: "Tahun Ajaran", kind: "select", reference: "academic-years" },
      { key: "admission_year", label: "Tahun Masuk", kind: "text" },
      { key: "status", label: "Status Siswa", kind: "select", options: STATUS_SISWA },
    ],
    selectSql: `SELECT s.id, s.nis, s.nisn, s.full_name, s.gender, s.status,
                       c.name AS class_name, d.name AS department_name,
                       u.username AS account_username`,
    fromSql: `FROM students s
              LEFT JOIN classes c ON c.id = s.class_id
              LEFT JOIN departments d ON d.id = s.department_id
              LEFT JOIN users u ON u.id = s.user_id`,
    softFilter: "s.deleted_at IS NULL",
    exportFilter: "deleted_at IS NULL",
    listColumns: [
      { key: "full_name", label: "Nama" },
      { key: "nis", label: "NIS" },
      { key: "class_name", label: "Kelas" },
      { key: "department_name", label: "Program" },
      { key: "account_username", label: "Akun" },
      { key: "status", label: "Status" },
    ],
    searchColumns: ["s.full_name", "s.nis", "s.nisn"],
    orderBy: "s.full_name",
    exportOrderBy: "full_name",
    softDelete: true,
    hasUpdatedAt: true,
    supportsAccounts: true,
    hasQr: true,
  },
  {
    key: "parents",
    label: "Data Orang Tua",
    singular: "Orang Tua",
    table: "parents",
    alias: "p",
    viewPermission: "parents.view",
    managePermission: "parents.manage",
    fields: [
      { key: "full_name", label: "Nama Lengkap", kind: "text", required: true, maxLength: 120 },
      { key: "phone", label: "Telepon", kind: "tel" },
      { key: "email", label: "Email", kind: "email", emptyAsNull: true },
      { key: "address", label: "Alamat", kind: "textarea" },
      { key: "occupation", label: "Pekerjaan", kind: "text" },
      { key: "is_verified", label: "Terverifikasi", kind: "boolean" },
    ],
    selectSql: `SELECT p.id, p.full_name, p.phone, p.email, p.occupation,
                       p.is_verified, u.username AS account_username`,
    fromSql: "FROM parents p LEFT JOIN users u ON u.id = p.user_id",
    listColumns: [
      { key: "full_name", label: "Nama" },
      { key: "phone", label: "Telepon" },
      { key: "email", label: "Email" },
      { key: "account_username", label: "Akun" },
      { key: "is_verified", label: "Verifikasi" },
    ],
    searchColumns: ["p.full_name", "p.phone", "p.email"],
    orderBy: "p.full_name",
    exportOrderBy: "full_name",
    softDelete: false,
    hasUpdatedAt: false,
    supportsAccounts: true,
  },
  {
    key: "subjects",
    label: "Mata Pelajaran",
    singular: "Mata Pelajaran",
    table: "subjects",
    alias: "su",
    viewPermission: "academic.view",
    managePermission: "academic.manage",
    fields: [
      { key: "code", label: "Kode", kind: "text", required: true, maxLength: 20 },
      { key: "name", label: "Nama Mata Pelajaran", kind: "text", required: true, maxLength: 120 },
      { key: "department_id", label: "Program Keahlian", kind: "select", reference: "departments" },
      { key: "category", label: "Kategori", kind: "select", options: [{ value: "Umum", label: "Umum" }, { value: "Kejuruan", label: "Kejuruan" }, { value: "Muatan Lokal", label: "Muatan Lokal" }] },
      { key: "kkm", label: "KKM", kind: "number" },
      { key: "is_active", label: "Aktif", kind: "boolean" },
    ],
    selectSql: `SELECT su.id, su.code, su.name, su.category, su.kkm, su.is_active,
                       d.name AS department_name`,
    fromSql: "FROM subjects su LEFT JOIN departments d ON d.id = su.department_id",
    listColumns: [
      { key: "code", label: "Kode" },
      { key: "name", label: "Mata Pelajaran" },
      { key: "department_name", label: "Program" },
      { key: "category", label: "Kategori" },
      { key: "kkm", label: "KKM" },
      { key: "is_active", label: "Status" },
    ],
    searchColumns: ["su.code", "su.name"],
    orderBy: "su.code, su.name",
    exportOrderBy: "code, name",
    softDelete: false,
    hasUpdatedAt: false,
  },
];

export function getResource(key: string): ResourceDef | null {
  return RESOURCES.find((resource) => resource.key === key) ?? null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type ValidationResult = {
  data?: Record<string, unknown>;
  errors?: Record<string, string>;
};

/** Validasi payload dari form maupun baris Excel dengan aturan yang sama. */
export function validatePayload(
  resource: ResourceDef,
  raw: Record<string, unknown>,
): ValidationResult {
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of resource.fields) {
    const value = raw[field.key];

    if (field.kind === "boolean") {
      data[field.key] =
        value === true || value === 1 || value === "1" || value === "true" || value === "on"
          ? 1
          : 0;
      continue;
    }

    if (field.kind === "list") {
      const rawList =
        typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
      const items = rawList
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
      if (field.required && items.length === 0) errors[field.key] = "Wajib diisi.";
      data[field.key] = JSON.stringify(items);
      continue;
    }

    if (field.kind === "number") {
      if (value === "" || value === null || value === undefined) {
        if (field.required) errors[field.key] = "Wajib diisi.";
        continue;
      }
      const number = Number(value);
      if (!Number.isFinite(number)) {
        errors[field.key] = "Harus berupa angka.";
        continue;
      }
      data[field.key] = number;
      continue;
    }

    const text =
      typeof value === "string"
        ? value.trim()
        : value === null || value === undefined
          ? ""
          : String(value).trim();

    if (field.required && !text) errors[field.key] = "Wajib diisi.";
    if (field.kind === "email" && text && !EMAIL_RE.test(text)) {
      errors[field.key] = "Format email tidak valid.";
    }
    if (field.kind === "date" && text && !DATE_RE.test(text)) {
      errors[field.key] = "Format tanggal harus YYYY-MM-DD.";
    }
    if (field.maxLength && text.length > field.maxLength) {
      errors[field.key] = `Maksimal ${field.maxLength} karakter.`;
    }
    if (field.options && text && !field.options.some((option) => option.value === text)) {
      errors[field.key] = "Pilihan tidak valid.";
    }
    if (field.reference && text && !/^[0-9a-f-]{36}$/i.test(text)) {
      errors[field.key] = "Referensi tidak valid.";
    }

    // Kolom referensi (FK) dan kolom UNIQUE tidak boleh berisi string kosong.
    if (!text && (field.emptyAsNull || field.reference)) data[field.key] = null;
    else data[field.key] = text;
  }

  return Object.keys(errors).length > 0 ? { errors } : { data };
}

/** Nilai tampilan tabel: boolean menjadi label, null menjadi em dash. */
export function displayValue(column: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (column === "is_active") return Number(value) === 1 ? "Aktif" : "Nonaktif";
  if (column === "is_verified") return Number(value) === 1 ? "Terverifikasi" : "Belum";
  if (column === "term") return Number(value) === 1 ? "Ganjil" : "Genap";
  if (column === "gender") return value === "L" ? "Laki-laki" : "Perempuan";
  return String(value);
}
