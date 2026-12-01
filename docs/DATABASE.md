# Database

## Lokasi & koneksi

- Development: file SQLite `data/smk-yp79.db` (dibuat otomatis oleh `npm run db:init`).
- Produksi: Turso/libSQL melalui `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`.

Skema: [`db/schema.sql`](../db/schema.sql). Migrasi + seed: [`scripts/db-init.mjs`](../scripts/db-init.mjs).

`npm run db:init` aman dijalankan berulang kali (menggunakan `CREATE TABLE IF NOT EXISTS` dan `INSERT OR IGNORE`). Untuk database produksi yang tidak bisa diakses dari lokal, Super Admin dapat menjalankan `POST /api/admin/migrate` lewat menu **Dashboard → Administrasi → Migrasi Sistem**; prosesnya idempoten dan memakai DDL yang sama dengan skema.

## Kelompok tabel

| Kelompok | Tabel |
| --- | --- |
| Identitas & akses | `users`, `roles`, `user_roles`, `permissions`, `role_permissions`, `login_attempts`, `password_reset_requests`, `audit_logs` |
| Pengaturan & CMS | `school_settings`, `programs`, `news_categories`, `news`, `achievements`, `galleries`, `gallery_images`, `announcements`, `notifications`, `contact_messages` |
| Administrasi akademik | `academic_years`, `semesters`, `departments`, `classes`, `teachers`, `students`, `parents`, `parent_student`, `class_students`, `subjects`, `teacher_subjects`, `schedules` |
| Absensi | `attendance_sessions`, `attendance_records` |
| Nilai | `grade_components`, `grades` |
| E-learning | `learning_materials`, `assignments`, `assignment_submissions` |
| PPDB | `ppdb_applications`, `ppdb_documents` |
| Koordinasi & program kerja | `workflow_tasks`, `workflow_approvals`, `workflow_history`, `coordination_messages`, `meeting_agendas`, `meeting_minutes`, `school_programs`, `program_progress` |

## Relasi penting

- `users.role` adalah peran utama; peran tambahan ada di `user_roles`. Hak akses konkret ada di `role_permissions` dan dicerminkan di `src/lib/rbac.ts`. Guard memakai `hasAnyPermission(user.roles, ...)`.
- `students.user_id` → akun login siswa; `students.class_id` → `classes`; `students.department_id` → `departments`.
- `parent_student` menghubungkan orang tua dan siswa; akses hanya aktif setelah `verified_at` terisi.
- `schedules` memakai `class_id`, `subject_id`, `teacher_id`, `day_of_week`, dan rentang `[start_time, end_time)`. Deteksi bentrok dicek di aplikasi untuk kelas atau guru pada hari dan tahun ajaran yang sama.
- `attendance_sessions.code` unik; `expires_at` menentukan masa berlaku sesi. `attendance_records` unik per `(session_id, student_id)` — mencegah presensi ganda.
- `students.qr_token` adalah UUID unik. Endpoint `/api/admin/students/qr/[id]` mengubahnya menjadi PNG; token dipakai oleh `/api/attendance/check-in` bersama kode sesi. Tidak ada scanner kamera.
- `grade_components` menentukan bobot per tahun/semester/mapel; total bobot dibatasi maksimal 100%. `grades` unik per `(student_id, subject_id, semester_id, component_id)`. Nilai akhir dihitung `SUM(score × weight) / SUM(weight)` untuk komponen berbobot > 0.
- `assignment_submissions` unik per `(assignment_id, student_id)`; status `submitted`, `graded`, atau `returned`.
- Soft delete dipakai pada `users`, `students`, `teachers` melalui kolom `deleted_at`.
- Modul Data Master Tahap 2 memakai registry `src/lib/admin/resources.ts` agar daftar tabel/kolom, validasi, dan relasi referensi konsisten antara halaman, CRUD, import, dan export.

## Data contoh

Seed membuat:

- 1 akun admin (`admin` / `Admin123!`, wajib ganti).
- 15 peran + 61 permission.
- Pengaturan website, 3 program keahlian, 3 berita, 3 prestasi, 1 album galeri berisi 4 gambar, 1 tahun ajaran, dan 3 jurusan.

Semua konten contoh diberi prefix `[Contoh]` dan `is_placeholder = 1`. Setelah admin menyimpan pengaturan, flag berubah menjadi `0`. Data master seperti siswa/guru/kelas sengaja tidak diisi agar tidak mengarang data resmi.

## Backup

Development:

```powershell
Copy-Item data\smk-yp79.db data\backup-YYYYMMDD.db
```

Produksi: gunakan fitur backup/restore dari dashboard Turso, atau ekspor database berkala. Simpan hasil backup di lokasi terpisah dari server aplikasi.

## Catatan migrasi ke MySQL

Skema sengaja memakai tipe dan sintaks SQLite/libSQL. Jika suatu hari memakai MySQL, yang perlu disesuaikan:

- `TEXT PRIMARY KEY` → `CHAR(36)`.
- `datetime('now')` → `NOW()`.
- `INTEGER` boolean → `TINYINT(1)`.
- `AUTOINCREMENT` tidak dipakai, sehingga tidak ada perubahan pada ID.

Layer service dan komponen tidak perlu diubah karena hanya bergantung pada helper `queryOne`/`queryAll`/`execute`.
