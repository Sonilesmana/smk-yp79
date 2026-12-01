/**
 * Inisialisasi database + seed data contoh.
 * Jalankan: npm run db:init
 *
 * Aman dijalankan berulang kali (idempotent): semua seed memakai INSERT OR IGNORE.
 * Data contoh diberi penanda "Contoh" dan flag is_placeholder = 1 agar tidak
 * disalahartikan sebagai informasi resmi sekolah.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createClient } from "@libsql/client";
import { hash } from "bcryptjs";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvLocal();

function resolveDatabaseConfig() {
  const configured = process.env.TURSO_DATABASE_URL?.trim();
  if (configured && !configured.startsWith("file:")) {
    return { url: configured, authToken: process.env.TURSO_AUTH_TOKEN || undefined };
  }
  const relative = configured?.replace(/^file:/, "") || "data/smk-yp79.db";
  const absolute = path.isAbsolute(relative)
    ? relative
    : path.resolve(process.cwd(), relative);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  return { url: `file:${absolute.replace(/\\/g, "/")}` };
}

const config = resolveDatabaseConfig();
const db = createClient(config);
const now = () => new Date().toISOString();

/**
 * ID deterministik untuk seed. INSERT OR IGNORE hanya benar-benar idempoten
 * jika baris induk dan anak memakai ID yang sama setiap kali dijalankan.
 */
function seedId(key) {
  const hash = createHash("sha256").update(`smk-yp79-seed-v1:${key}`).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const roles = [
  ["super_admin", "Super Admin"],
  ["admin_sekolah", "Admin Sekolah"],
  ["kepala_sekolah", "Kepala Sekolah"],
  ["wakil_kepala_sekolah", "Wakil Kepala Sekolah"],
  ["guru", "Guru"],
  ["wali_kelas", "Wali Kelas"],
  ["siswa", "Siswa"],
  ["orang_tua", "Orang Tua"],
  ["operator", "Operator Administrasi"],
  ["kurikulum", "Kurikulum"],
  ["kesiswaan", "Kesiswaan"],
  ["bk", "Bimbingan & Konseling"],
  ["hubin", "Hubungan Industri"],
  ["petugas_absen", "Petugas Absen"],
  ["kaprog", "Kaprog (TKJ/TJKT, TSM, AKL)"],
];

const permissionKeys = [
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
];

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

const rolePermissions = {
  super_admin: permissionKeys,
  admin_sekolah: permissionKeys.filter((key) => key !== "audit.view"),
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

async function main() {
  const schemaPath = path.join(process.cwd(), "db", "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");
  console.log(`Database: ${config.url.replace(/:.*@/, ":***@")}`);
  await db.executeMultiple(schema);
  console.log("Skema database siap.");

  const statements = [];
  const insert = (sql, params = []) => statements.push({ sql, args: params });

  for (const [name, label] of roles) {
    insert(
      "INSERT OR IGNORE INTO roles (id, name, label, description) VALUES (?, ?, ?, ?)",
      [seedId(`role:${name}`), name, label, `Role ${label}`],
    );
  }

  for (const key of permissionKeys) {
    insert("INSERT OR IGNORE INTO permissions (id, key, label, module) VALUES (?, ?, ?, ?)", [
      seedId(`permission:${key}`),
      key,
      key.replace(/\./g, " "),
      key.split(".")[0],
    ]);
  }

  for (const [role, keys] of Object.entries(rolePermissions)) {
    for (const key of keys) {
      insert(
        "INSERT OR IGNORE INTO role_permissions (role_id, permission_key) SELECT id, ? FROM roles WHERE name = ?",
        [key, role],
      );
    }
  }

  const passwordHash = await hash("Admin123!", 12);
  insert(
    `INSERT OR IGNORE INTO users
      (id, username, email, password_hash, full_name, role, status, must_change_password)
     VALUES (?, ?, ?, ?, ?, ?, 'active', 1)`,
    [
      seedId("user:admin"),
      "admin",
      "admin@contoh.smkyp79.sch.id",
      passwordHash,
      "Administrator (Contoh)",
      "super_admin",
    ],
  );

  // Pastikan akun lama tetap memiliki peran utamanya di tabel multi-role.
  for (const [name] of roles) {
    insert(
      `INSERT OR IGNORE INTO user_roles (user_id, role, scope_type, scope_id)
       SELECT id, ?, 'school', '' FROM users WHERE role = ? AND deleted_at IS NULL`,
      [name, name],
    );
  }

  const settings = {
    school_name: "SMK YP 79 Majalaya",
    tagline: "[Contoh] Menyiapkan generasi terampil, berakhlak, dan siap kerja.",
    short_description:
      "[Contoh] Sekolah menengah kejuruan yang berfokus pada pembelajaran praktik dan pengembangan kompetensi.",
    history:
      "[Contoh] Sejarah sekolah belum diisi. Ubah melalui Dashboard → Pengaturan Website.",
    vision: "[Contoh] Menjadi sekolah kejuruan yang unggul dan berdaya saing.",
    mission:
      "[Contoh] Menyelenggarakan pendidikan kejuruan yang relevan dengan kebutuhan dunia kerja.",
    goals: "[Contoh] Menghasilkan lulusan yang kompeten, mandiri, dan berintegritas.",
    address: "[Contoh] Alamat sekolah belum diisi — ubah melalui Dashboard → Pengaturan Website.",
    phone: "[Contoh] 0000-0000-0000",
    email: "[Contoh] belum-diisi@contoh.local",
    social_facebook: "",
    social_instagram: "",
    social_youtube: "",
    hero_image_url: "/illustrations/hero-school.svg",
    ppdb_year: "[Contoh] 2026/2027",
    ppdb_schedule: "[Contoh] Jadwal PPDB belum diisi — ubah melalui Dashboard → Pengaturan Website.",
    ppdb_requirements:
      "[Contoh] 1. Formulir pendaftaran\n2. Fotokopi akta kelahiran\n3. Fotokopi kartu keluarga\n4. Fotokopi Ijazah/SKL",
    ppdb_flow:
      "[Contoh] 1. Daftar online\n2. Unggah dokumen\n3. Verifikasi berkas\n4. Pengumuman hasil",
  };
  for (const [key, value] of Object.entries(settings)) {
    insert(
      "INSERT OR IGNORE INTO school_settings (key, value, is_placeholder) VALUES (?, ?, 1)",
      [key, value],
    );
  }

  const programs = [
    {
      slug: "teknik-komputer-dan-jaringan",
      name: "[Contoh] Teknik Komputer dan Jaringan",
      description:
        "[Contoh] Program pembelajaran di bidang komputer, jaringan, dan infrastruktur digital.",
      competencies: ["Instalasi jaringan", "Konfigurasi server", "Troubleshooting", "Keamanan jaringan"],
      image: "/illustrations/program-tjkt.svg",
    },
    {
      slug: "rekayasa-perangkat-lunak",
      name: "[Contoh] Rekayasa Perangkat Lunak",
      description:
        "[Contoh] Program pembelajaran pengembangan perangkat lunak dan aplikasi digital.",
      competencies: ["Pemrograman web", "Basis data", "UI/UX dasar", "Pengujian aplikasi"],
      image: "/illustrations/program-rpl.svg",
    },
    {
      slug: "teknik-elektronika",
      name: "[Contoh] Teknik Elektronika",
      description:
        "[Contoh] Program pembelajaran di bidang elektronika, instrumentasi, dan otomasi.",
      competencies: ["Rangkaian elektronik", "Instrumentasi", "Otomasi industri", "Pemeliharaan sistem"],
      image: "/illustrations/program-elektronika.svg",
    },
  ];
  for (const [index, program] of programs.entries()) {
    insert(
      `INSERT OR IGNORE INTO programs
        (id, slug, name, description, image_url, competencies, curriculum, facilities, projects, careers, certification, is_placeholder, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        seedId(`program:${program.slug}`),
        program.slug,
        program.name,
        program.description,
        program.image,
        JSON.stringify(program.competencies),
        JSON.stringify(["[Contoh] Kurikulum belum diisi — ubah melalui admin."]),
        JSON.stringify(["[Contoh] Laboratorium belum diisi — ubah melalui admin."]),
        JSON.stringify(["[Contoh] Proyek praktik belum diisi — ubah melalui admin."]),
        JSON.stringify(["[Contoh] Peluang kerja belum diisi — ubah melalui admin."]),
        JSON.stringify(["[Contoh] Sertifikasi belum diisi — ubah melalui admin."]),
        index,
      ],
    );
  }

  const categoryId = seedId("category:umum");
  insert("INSERT OR IGNORE INTO news_categories (id, name, slug) VALUES (?, ?, ?)", [
    categoryId,
    "Umum",
    "umum",
  ]);
  insert("INSERT OR IGNORE INTO news_categories (id, name, slug) VALUES (?, ?, ?)", [
    seedId("category:akademik"),
    "Akademik",
    "akademik",
  ]);
  insert("INSERT OR IGNORE INTO news_categories (id, name, slug) VALUES (?, ?, ?)", [
    seedId("category:prestasi"),
    "Prestasi",
    "prestasi",
  ]);

  const sampleNews = [
    ["contoh-berita-pertama", "[Contoh] Judul berita pertama", "Ringkasan berita contoh. Ubah atau hapus melalui Dashboard → Berita."],
    ["contoh-berita-kedua", "[Contoh] Judul berita kedua", "Ringkasan berita contoh. Ubah atau hapus melalui Dashboard → Berita."],
    ["contoh-berita-ketiga", "[Contoh] Judul berita ketiga", "Ringkasan berita contoh. Ubah atau hapus melalui Dashboard → Berita."],
  ];
  for (const [slug, title, summary] of sampleNews) {
    insert(
      `INSERT OR IGNORE INTO news
        (id, slug, title, summary, content, thumbnail_url, category_id, status, published_at, is_placeholder)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, 1)`,
      [
        seedId(`news:${slug}`),
        slug,
        title,
        summary,
        `<p>${summary}</p><p>Konten ini adalah placeholder. Ganti melalui dashboard admin.</p>`,
        "/illustrations/news-placeholder.svg",
        categoryId,
        now(),
      ],
    );
  }

  const achievements = [
    ["[Contoh] Prestasi pertama", "Siswa", "[Contoh] Nama siswa", "Lomba contoh", "Sekolah"],
    ["[Contoh] Prestasi kedua", "Guru", "[Contoh] Nama guru", "Lomba contoh", "Kabupaten"],
    ["[Contoh] Prestasi ketiga", "Sekolah", "SMK YP 79 Majalaya", "Lomba contoh", "Provinsi"],
  ];
  for (const [title, category, achievedBy, eventName, level] of achievements) {
    insert(
      `INSERT OR IGNORE INTO achievements
        (id, title, category, achieved_by, event_name, level, achieved_at, image_url, is_placeholder)
       VALUES (?, ?, ?, ?, ?, ?, date('now'), '/illustrations/achievement-placeholder.svg', 1)`,
      [seedId(`achievement:${title}`), title, category, achievedBy, eventName, level],
    );
  }

  const galleryId = seedId("gallery:aktivitas-sekolah");
  insert(
    "INSERT OR IGNORE INTO galleries (id, slug, name, description, cover_url) VALUES (?, ?, ?, ?, ?)",
    [
      galleryId,
      "aktivitas-sekolah",
      "[Contoh] Aktivitas Sekolah",
      "[Contoh] Dokumentasi kegiatan sekolah. Ubah melalui Dashboard → Galeri.",
      "/illustrations/gallery-1.svg",
    ],
  );
  for (let i = 1; i <= 4; i += 1) {
    insert(
      "INSERT OR IGNORE INTO gallery_images (id, gallery_id, image_url, caption, sort_order) VALUES (?, ?, ?, ?, ?)",
      [
        seedId(`gallery-image:aktivitas-sekolah:${i}`),
        galleryId,
        `/illustrations/gallery-${i}.svg`,
        `[Contoh] Foto kegiatan ${i}`,
        i,
      ],
    );
  }

  const academicYearId = seedId("academic-year:2026/2027");
  insert(
    "INSERT OR IGNORE INTO academic_years (id, name, is_active) VALUES (?, ?, 1)",
    [academicYearId, "[Contoh] 2026/2027"],
  );
  for (const [index, code] of ["TJKT", "RPL", "TE"].entries()) {
    insert(
      "INSERT OR IGNORE INTO departments (id, code, name, description, sort_order) VALUES (?, ?, ?, ?, ?)",
      [
        seedId(`department:${code}`),
        code,
        `[Contoh] Program ${code}`,
        "[Contoh] Deskripsi program keahlian belum diisi — ubah melalui admin.",
        index,
      ],
    );
  }

  await db.batch(statements, "write");
  console.log(`Seed selesai: ${statements.length} operasi. Akun admin: admin / Admin123! (wajib diubah).`);
}

main()
  .catch((error) => {
    console.error("Gagal inisialisasi database:", error);
    process.exitCode = 1;
  })
  .finally(() => db.close());
