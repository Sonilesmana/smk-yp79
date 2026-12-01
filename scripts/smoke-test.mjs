/**
 * Smoke test runtime untuk modul Tahap 3/4.
 * Menjalankan alur CRUD, absensi, nilai, e-learning, CMS, PPDB, notifikasi,
 * portal orang tua, laporan, dan RBAC. Semua data uji memakai prefiks [UJI]
 * dan dibersihkan di blok finally.
 */
import { createClient } from "@libsql/client";
import path from "node:path";

const BASE = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000";
const DB_FILE = process.env.SMOKE_DB_FILE || path.resolve(process.cwd(), "data/smk-yp79.db");
const db = createClient({ url: `file:${DB_FILE.replace(/\\/g, "/")}` });

const startedAt = new Date().toISOString().slice(0, 19).replace("T", " ");
const stamp = Date.now().toString().slice(-9);
const ids = {};
const checks = [];
let failures = 0;

function check(name, ok, detail = "") {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

function cookieFrom(response) {
  const values = response.headers.getSetCookie?.() ?? [];
  return values.map((value) => value.split(";")[0]).join("; ");
}

async function request(label, urlPath, options = {}) {
  const { method = "GET", body, cookie, expected = [200], raw = false } = options;
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  const text = await response.text();
  let json = null;
  if (!raw) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  const ok = expected.includes(response.status);
  const error = json?.error ? ` (${json.error})` : "";
  check(label, ok, `${response.status}${error}`);
  return { status: response.status, json, text, response };
}

async function one(sql, args = []) {
  const result = await db.execute({ sql, args });
  return result.rows[0] ?? null;
}

async function deleteIn(table, column, values) {
  const clean = values.filter(Boolean);
  if (clean.length === 0) return;
  await db.execute({
    sql: `DELETE FROM ${table} WHERE ${column} IN (${clean.map(() => "?").join(", ")})`,
    args: clean,
  });
}

function extractId(json) {
  return json?.id ?? json?.row?.id ?? json?.item?.id ?? null;
}

async function login(label, username, password) {
  const result = await request(label, "/api/auth/login", {
    method: "POST",
    body: { identifier: username, password },
    expected: [200],
  });
  return cookieFrom(result.response);
}

async function createMaster(label, resource, payload, adminCookie) {
  const result = await request(label, `/api/admin/data/${resource}`, {
    method: "POST",
    body: payload,
    cookie: adminCookie,
    expected: [201],
  });
  const id = extractId(result.json);
  check(`${label} → id`, Boolean(id), id ?? "tidak ada");
  return id;
}

async function generateAccount(label, resource, id, adminCookie) {
  const result = await request(label, "/api/admin/accounts/generate", {
    method: "POST",
    body: { resource, ids: [id] },
    cookie: adminCookie,
    expected: [200],
  });
  const credential = result.json?.credentials?.[0];
  if (!credential?.username || !credential?.password) {
    throw new Error(`${label}: kredensial tidak dibuat`);
  }
  check(`${label} → kredensial`, true);
  return credential;
}

async function cleanup() {
  console.log("\nMembersihkan data uji...");
  try {
    await deleteIn("assignment_submissions", "assignment_id", [ids.assignment]);
    await deleteIn("assignments", "id", [ids.assignment]);
    await deleteIn("learning_materials", "id", [ids.material]);
    await deleteIn("grades", "student_id", [ids.student, ids.acceptedStudent]);
    await deleteIn("grade_components", "id", [ids.component]);
    await deleteIn("attendance_records", "session_id", [ids.session]);
    await deleteIn("attendance_sessions", "id", [ids.session]);
    await deleteIn("coordination_messages", "task_id", [ids.workflowTask]);
    await deleteIn("workflow_approvals", "task_id", [ids.workflowTask]);
    await deleteIn("workflow_history", "task_id", [ids.workflowTask]);
    await deleteIn("workflow_tasks", "id", [ids.workflowTask]);
    await db.execute({
      sql: "DELETE FROM notifications WHERE link = '/dashboard/koordinasi' AND created_at >= ?",
      args: [startedAt],
    });
    await deleteIn("schedules", "id", [ids.schedule]);
    await deleteIn("notifications", "title", ["[UJI] Notifikasi"]);
    await db.execute({
      sql: "DELETE FROM parent_student WHERE parent_id = ? OR student_id = ?",
      args: [ids.parent, ids.student],
    });
    await deleteIn("ppdb_documents", "application_id", [ids.ppdb]);
    await deleteIn("ppdb_applications", "id", [ids.ppdb]);
    await deleteIn("announcements", "title", ["[UJI] Pengumuman"]);
    await deleteIn("news", "id", [ids.news]);
    await deleteIn("galleries", "id", [ids.gallery]);
    await db.execute({
      sql: "DELETE FROM audit_logs WHERE created_at >= ? OR detail LIKE '%[UJI]%' OR entity_id = ?",
      args: [startedAt, ids.ppdbRegistration ?? ""],
    });
    // Akun admin bawaan bukan data uji — sengaja tidak dihapus.
    await deleteIn("users", "id", [ids.studentUser, ids.parentUser, ids.teacherUser]);
    await deleteIn("students", "id", [ids.student, ids.acceptedStudent]);
    await deleteIn("parents", "id", [ids.parent]);
    await deleteIn("classes", "id", [ids.class]);
    await deleteIn("subjects", "id", [ids.subject]);
    await deleteIn("teachers", "id", [ids.teacher]);
    await deleteIn("semesters", "id", [ids.semester]);
    await db.close();
    console.log("Pembersihan selesai.");
  } catch (error) {
    console.error("Gagal membersihkan data uji:", error);
    failures += 1;
  }
}

try {
  console.log(`Smoke test: ${BASE}\n`);

  const unauth = await request("akses tanpa login ditolak", "/api/admin/schedules", {
    expected: [401],
  });
  check("tanpa login benar-benar 401", unauth.status === 401);

  const adminLogin = await request("login admin", "/api/auth/login", {
    method: "POST",
    body: { identifier: "admin", password: "Admin123!" },
    expected: [200],
  });
  const adminCookie = cookieFrom(adminLogin.response);
  check("admin mendapat cookie", Boolean(adminCookie));
  const adminRow = await one("SELECT id FROM users WHERE username = 'admin' LIMIT 1");
  ids.adminId = adminRow?.id ?? null;

  const migration = await request("migrasi sistem", "/api/admin/migrate", {
    method: "POST",
    cookie: adminCookie,
  });
  check("migrasi menghasilkan 15 role", Number(migration.json?.roles) >= 15, String(migration.json?.roles));
  check(
    "migrasi menghasilkan permission lengkap",
    Number(migration.json?.permissions) >= 61,
    String(migration.json?.permissions),
  );

  const years = await request("daftar tahun ajaran", "/api/admin/data/academic-years", {
    cookie: adminCookie,
  });
  const yearId = years.json?.rows?.find((row) => Number(row.is_active) === 1)?.id ?? years.json?.rows?.[0]?.id;
  check("tahun ajaran tersedia", Boolean(yearId), yearId ?? "kosong");

  const departments = await request("daftar program keahlian", "/api/admin/data/departments", {
    cookie: adminCookie,
  });
  const departmentId = departments.json?.rows?.[0]?.id;
  check("program keahlian tersedia", Boolean(departmentId), departmentId ?? "kosong");

  ids.semester = await createMaster(
    "buat semester",
    "semesters",
    {
      academic_year_id: yearId,
      term: "1",
      name: `[UJI] Ganjil ${stamp}`,
      start_date: `${new Date().getFullYear()}-07-01`,
      end_date: `${new Date().getFullYear()}-12-31`,
      is_active: true,
    },
    adminCookie,
  );
  ids.teacher = await createMaster(
    "buat guru",
    "teachers",
    { full_name: `[UJI] Guru ${stamp}`, position: "[UJI] Penguji", is_active: true },
    adminCookie,
  );
  ids.subject = await createMaster(
    "buat mata pelajaran",
    "subjects",
    {
      code: `UJI${stamp.slice(-6)}`,
      name: `[UJI] Mapel ${stamp}`,
      department_id: departmentId,
      category: "Umum",
      kkm: 75,
      is_active: true,
    },
    adminCookie,
  );
  ids.class = await createMaster(
    "buat kelas",
    "classes",
    {
      name: `[UJI] X-${stamp.slice(-4)}`,
      grade_level: 10,
      department_id: departmentId,
      academic_year_id: yearId,
      is_active: true,
    },
    adminCookie,
  );
  ids.student = await createMaster(
    "buat siswa",
    "students",
    {
      nis: `9${stamp}`,
      nisn: `0${stamp}`,
      full_name: `[UJI] Siswa ${stamp}`,
      gender: "L",
      department_id: departmentId,
      class_id: ids.class,
      academic_year_id: yearId,
      status: "active",
    },
    adminCookie,
  );
  ids.parent = await createMaster(
    "buat orang tua",
    "parents",
    { full_name: `[UJI] Orang Tua ${stamp}`, phone: "081234500000", is_verified: true },
    adminCookie,
  );

  const schedulePayload = {
    class_id: ids.class,
    subject_id: ids.subject,
    teacher_id: ids.teacher,
    day_of_week: 1,
    start_time: "07:00",
    end_time: "08:00",
    academic_year_id: yearId,
    semester_id: ids.semester,
    room: "[UJI] R1",
  };
  const schedule = await request("buat jadwal", "/api/admin/schedules", {
    method: "POST",
    body: schedulePayload,
    cookie: adminCookie,
    expected: [201],
  });
  ids.schedule = schedule.json?.id;
  await request("bentrok jadwal ditolak", "/api/admin/schedules", {
    method: "POST",
    body: { ...schedulePayload, start_time: "07:30", end_time: "08:30" },
    cookie: adminCookie,
    expected: [409],
  });
  await request("daftar jadwal", "/api/admin/schedules?class_id=" + ids.class, {
    cookie: adminCookie,
  });

  const sessionDate = new Date().toISOString().slice(0, 10);
  const session = await request("buat sesi absensi", "/api/attendance/sessions", {
    method: "POST",
    body: {
      class_id: ids.class,
      subject_id: ids.subject,
      teacher_id: ids.teacher,
      session_date: sessionDate,
      start_time: "07:00",
      duration_minutes: 60,
      mode: "session_qr",
    },
    cookie: adminCookie,
    expected: [201],
  });
  ids.session = session.json?.id;
  const qrRow = await one("SELECT qr_token FROM students WHERE id = ?", [ids.student]);
  const checkIn = await request("check-in manual", "/api/attendance/check-in", {
    method: "POST",
    body: { code: session.json?.code, token: String(qrRow?.qr_token ?? "").toLowerCase() },
    cookie: adminCookie,
    expected: [200],
  });
  check("check-in mengembalikan status", Boolean(checkIn.json?.status), checkIn.json?.status ?? "-");
  const records = await request(
    "daftar presensi",
    `/api/attendance/sessions/${ids.session}/records`,
    { cookie: adminCookie },
  );
  check("presensi tersimpan", (records.json?.rows?.length ?? 0) >= 1);

  const component = await request("buat komponen nilai", "/api/admin/grade-components", {
    method: "POST",
    body: {
      academic_year_id: yearId,
      semester_id: ids.semester,
      subject_id: ids.subject,
      name: "[UJI] Tugas",
      weight: 40,
      sort_order: 1,
    },
    cookie: adminCookie,
    expected: [201],
  });
  ids.component = component.json?.id;
  await request("simpan nilai massal", "/api/admin/grades", {
    method: "POST",
    body: {
      academic_year_id: yearId,
      semester_id: ids.semester,
      subject_id: ids.subject,
      class_id: ids.class,
      entries: [{ student_id: ids.student, scores: { [ids.component]: 85 } }],
    },
    cookie: adminCookie,
    expected: [200, 201],
  });
  const summary = await request(
    "ringkasan nilai",
    `/api/admin/grades?view=summary&student_id=${ids.student}`,
    { cookie: adminCookie },
  );
  check("nilai akhir terhitung", Number(summary.json?.rows?.[0]?.final_score) === 85);

  const material = await request("buat materi", "/api/admin/elearning/materials", {
    method: "POST",
    body: {
      title: `[UJI] Materi ${stamp}`,
      description: "[UJI] Deskripsi materi",
      file_url: "/uji/materi.pdf",
      file_type: "pdf",
      subject_id: ids.subject,
      class_id: ids.class,
      teacher_id: ids.teacher,
      academic_year_id: yearId,
      semester_id: ids.semester,
    },
    cookie: adminCookie,
    expected: [201],
  });
  ids.material = material.json?.id;

  const assignment = await request("buat tugas", "/api/admin/elearning/assignments", {
    method: "POST",
    body: {
      title: `[UJI] Tugas ${stamp}`,
      instructions: "[UJI] Instruksi tugas",
      subject_id: ids.subject,
      class_id: ids.class,
      teacher_id: ids.teacher,
      academic_year_id: yearId,
      semester_id: ids.semester,
      due_at: new Date(Date.now() + 86400000).toISOString(),
      max_score: 100,
    },
    cookie: adminCookie,
    expected: [201],
  });
  ids.assignment = assignment.json?.id;

  const siswaAccount = await generateAccount(
    "generate akun siswa",
    "students",
    ids.student,
    adminCookie,
  );
  const studentCookie = await login(
    "login siswa",
    siswaAccount.username,
    siswaAccount.password,
  );
  const siswaUser = await one("SELECT id FROM users WHERE username = ?", [siswaAccount.username]);
  ids.studentUser = siswaUser?.id ?? null;

  await request("daftar tugas untuk siswa", `/api/admin/elearning/assignments?student_id=${ids.student}`, {
    cookie: studentCookie,
  });
  await request("kumpulkan tugas", `/api/admin/elearning/assignments/${ids.assignment}/submissions`, {
    method: "POST",
    body: { assignment_id: ids.assignment, file_url: "/uji/jawaban.txt", note: "[UJI] Jawaban" },
    cookie: studentCookie,
    expected: [200, 201],
  });
  const submission = await one(
    "SELECT id FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?",
    [ids.assignment, ids.student],
  );
  ids.submission = submission?.id ?? null;
  check("pengumpulan tersimpan", Boolean(ids.submission));
  await request("nilai pengumpulan", `/api/admin/elearning/submissions/${ids.submission}`, {
    method: "PUT",
    body: { score: 90, feedback: "[UJI] Baik", status: "graded" },
    cookie: adminCookie,
  });

  const teacherAccount = await generateAccount(
    "generate akun guru",
    "teachers",
    ids.teacher,
    adminCookie,
  );
  const teacherCookie = await login("login guru", teacherAccount.username, teacherAccount.password);
  const teacherUser = await one("SELECT id FROM users WHERE username = ?", [teacherAccount.username]);
  ids.teacherUser = teacherUser?.id ?? null;
  await request("guru ditolak buat jadwal", "/api/admin/schedules", {
    method: "POST",
    body: schedulePayload,
    cookie: teacherCookie,
    expected: [403],
  });

  await request("buat berita", "/api/admin/cms/news", {
    method: "POST",
    body: {
      title: `[UJI] Berita ${stamp}`,
      summary: "[UJI] Ringkasan",
      content: "<p>[UJI] Konten berita</p>",
      status: "draft",
      is_placeholder: true,
    },
    cookie: adminCookie,
    expected: [201],
  });
  const newsRow = await one("SELECT id FROM news WHERE title LIKE ? ORDER BY created_at DESC LIMIT 1", [
    `%[UJI] Berita ${stamp}%`,
  ]);
  ids.news = newsRow?.id ?? null;

  const achievement = await request("buat prestasi", "/api/admin/cms/achievements", {
    method: "POST",
    body: {
      title: `[UJI] Prestasi ${stamp}`,
      category: "[UJI] Akademik",
      achieved_by: "[UJI] Siswa",
      level: "Sekolah",
      description: "[UJI] Deskripsi",
      is_placeholder: true,
    },
    cookie: adminCookie,
    expected: [201],
  });
  ids.achievement = achievement.json?.id;

  const announcement = await request("buat pengumuman", "/api/admin/cms/announcements", {
    method: "POST",
    body: {
      title: `[UJI] Pengumuman ${stamp}`,
      content: "[UJI] Isi pengumuman",
      audience: "public",
      priority: "normal",
      is_published: true,
    },
    cookie: adminCookie,
    expected: [201],
  });
  ids.announcement = announcement.json?.id;

  const gallery = await request("buat galeri", "/api/admin/cms/galleries", {
    method: "POST",
    body: { name: `[UJI] Galeri ${stamp}`, description: "[UJI] Galeri uji", is_active: false },
    cookie: adminCookie,
    expected: [201],
  });
  ids.gallery = gallery.json?.id;
  await request("tambah gambar galeri", `/api/admin/cms/galleries/${ids.gallery}/images`, {
    method: "POST",
    body: { image_url: "/uji/gambar.svg", caption: "[UJI] Gambar", sort_order: 1 },
    cookie: adminCookie,
    expected: [201],
  });

  await request("daftar PPDB admin", "/api/admin/ppdb", { cookie: adminCookie });
  const ppdb = await request("kirim PPDB publik", "/api/ppdb", {
    method: "POST",
    body: {
      full_name: `[UJI] Pendaftar ${stamp}`,
      gender: "L",
      birth_place: "Majalaya",
      birth_date: "2010-01-01",
      address: "[UJI] Alamat contoh uji",
      previous_school: "[UJI] SMP Contoh",
      phone: "081234567890",
      email: `uji${stamp}@example.test`,
      parent_name: `[UJI] Wali ${stamp}`,
      parent_phone: "081234567891",
      department_id: departmentId,
    },
    expected: [201],
  });
  ids.ppdbRegistration = ppdb.json?.registrationNo ?? null;
  const ppdbList = await request(
    "cari PPDB",
    `/api/admin/ppdb?q=${encodeURIComponent(`[UJI] Pendaftar ${stamp}`)}`,
    { cookie: adminCookie },
  );
  ids.ppdb = ppdbList.json?.rows?.[0]?.id ?? null;
  check("PPDB ditemukan di admin", Boolean(ids.ppdb));
  await request("verifikasi PPDB", `/api/admin/ppdb/${ids.ppdb}`, {
    method: "PATCH",
    body: { status: "verified", verification_notes: "[UJI] Terverifikasi" },
    cookie: adminCookie,
  });
  const acceptNis = `8${stamp}`;
  await request("terima PPDB", `/api/admin/ppdb/${ids.ppdb}/accept`, {
    method: "POST",
    body: { nis: acceptNis, class_id: ids.class, department_id: departmentId, academic_year_id: yearId },
    cookie: adminCookie,
    expected: [200, 201],
  });
  const accepted = await one("SELECT id FROM students WHERE nis = ?", [acceptNis]);
  ids.acceptedStudent = accepted?.id ?? null;
  check("siswa hasil PPDB dibuat", Boolean(ids.acceptedStudent));

  await request("kirim notifikasi", "/api/admin/notifications", {
    method: "POST",
    body: {
      user_id: ids.adminId,
      title: "[UJI] Notifikasi",
      body: "[UJI] Isi notifikasi uji",
      category: "uji",
      link: "/dashboard/notifikasi",
    },
    cookie: adminCookie,
    expected: [201],
  });
  await request("notifikasi saya", "/api/notifications", { cookie: adminCookie });
  const notification = await one(
    "SELECT id FROM notifications WHERE title = '[UJI] Notifikasi' ORDER BY created_at DESC LIMIT 1",
  );
  ids.notification = notification?.id ?? null;
  await request("tandai dibaca", `/api/notifications/${ids.notification}`, {
    method: "PATCH",
    cookie: adminCookie,
  });

  await request("hubungkan orang tua", "/api/admin/parent-links", {
    method: "POST",
    body: { parent_id: ids.parent, student_id: ids.student, relation: "Orang Tua" },
    cookie: adminCookie,
    expected: [201],
  });
  const parentAccount = await generateAccount(
    "generate akun orang tua",
    "parents",
    ids.parent,
    adminCookie,
  );
  const parentCookie = await login(
    "login orang tua",
    parentAccount.username,
    parentAccount.password,
  );
  const parentUser = await one("SELECT id FROM users WHERE username = ?", [parentAccount.username]);
  ids.parentUser = parentUser?.id ?? null;
  const children = await request("daftar anak", "/api/portal/anak", { cookie: parentCookie });
  check("anak terlihat di portal", (children.json?.length ?? 0) >= 1);
  await request("detail anak", `/api/portal/anak/${ids.student}`, { cookie: parentCookie });

  const coordinationUsers = await request("daftar penerima koordinasi", "/api/coordination/users", {
    cookie: adminCookie,
  });
  check(
    "penerima koordinasi tersedia",
    (coordinationUsers.json?.users ?? []).some((user) => user.id === ids.parentUser),
  );
  const coordinationTask = await request(
    "buat tugas koordinasi",
    "/api/coordination/tasks",
    {
      method: "POST",
      body: {
        title: `[UJI] Koordinasi ${stamp}`,
        description: `[UJI] Permintaan rekap data untuk smoke test ${stamp}.`,
        type: "data_request",
        priority: "high",
        recipient_id: ids.parentUser,
        deadline: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      },
      cookie: adminCookie,
      expected: [201],
    },
  );
  ids.workflowTask = coordinationTask.json?.id ?? null;
  check(
    "nomor referensi otomatis",
    /^KOOR\//.test(String(coordinationTask.json?.referenceNo ?? "")),
    coordinationTask.json?.referenceNo ?? "-",
  );
  await request("daftar tugas koordinasi", "/api/coordination/tasks", { cookie: adminCookie });
  await request("detail tugas koordinasi", `/api/coordination/tasks/${ids.workflowTask}`, {
    cookie: adminCookie,
  });
  await request("pesan koordinasi", "/api/coordination/messages", {
    method: "POST",
    body: {
      task_id: ids.workflowTask,
      recipient_id: ids.parentUser,
      body: `[UJI] Pesan koordinasi ${stamp}`,
    },
    cookie: adminCookie,
    expected: [201],
  });
  await request("setujui tugas koordinasi", `/api/coordination/tasks/${ids.workflowTask}`, {
    method: "PATCH",
    body: { status: "approved", note: `[UJI] Disetujui ${stamp}` },
    cookie: adminCookie,
  });
  const approvedTask = await request("detail tugas setelah persetujuan", `/api/coordination/tasks/${ids.workflowTask}`, {
    cookie: adminCookie,
  });
  check(
    "riwayat status tercatat",
    (approvedTask.json?.history ?? []).some((item) => item.to_status === "approved"),
  );
  check(
    "approval tercatat",
    (approvedTask.json?.approvals ?? []).some((item) => item.status === "approved"),
  );
  const coordinationPage = await request("halaman pusat koordinasi", "/dashboard/koordinasi", {
    cookie: adminCookie,
    raw: true,
  });
  check(
    "halaman koordinasi tersedia",
    coordinationPage.text.includes("Pusat Koordinasi Sekolah"),
  );

  await request("ringkasan laporan", "/api/reports/summary", { cookie: adminCookie });
  const excel = await request("ekspor Excel", "/api/reports/export?type=students&format=excel", {
    cookie: adminCookie,
    raw: true,
  });
  check(
    "Excel terkirim",
    String(excel.response.headers.get("content-type") ?? "").includes("spreadsheetml"),
  );
  const pdf = await request("ekspor PDF", "/api/reports/export?type=attendance&format=pdf", {
    cookie: adminCookie,
    raw: true,
  });
  check("PDF terkirim", String(pdf.response.headers.get("content-type") ?? "").includes("pdf"));
} catch (error) {
  console.error("Smoke test dihentikan karena error:", error);
  failures += 1;
} finally {
  await cleanup();
  console.log(`\nHasil: ${checks.length - failures}/${checks.length} pemeriksaan lolos.`);
  if (failures > 0) process.exitCode = 1;
}
