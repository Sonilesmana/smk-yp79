# Arsitektur Sistem Manajemen Sekolah SMK YP 79 Majalaya

Dokumen fondasi untuk **satu aplikasi terintegrasi** dengan satu database, satu autentikasi, dan 15 role yang saling terhubung.

> Status: rancangan fondasi + progres implementasi. Bagian yang sudah ada tidak boleh ditimpa tanpa migrasi data.

## Status implementasi

| Komponen | Kondisi aktual | Keterangan |
| --- | --- | --- |
| 15 role | **Sudah** (Fase 1) | `src/lib/rbac.ts`; 6 role baru: `kurikulum`, `kesiswaan`, `bk`, `hubin`, `petugas_absen`, `kaprog` |
| Multi-role | **Sudah** (Fase 1) | Tabel `user_roles`; `AuthUser.roles`; guard memakai `hasAnyPermission` |
| Permission | **Sudah** (Fase 1) | 61 permission, termasuk koordinasi, workflow, disiplin, konseling, industri, PKL, inventaris, surat, dokumen |
| Pusat Koordinasi & workflow | **Sudah** (Fase 2) | `/dashboard/koordinasi`; tabel `workflow_tasks`, `workflow_approvals`, `workflow_history`, `coordination_messages`; nomor referensi `KOOR/{tahun}/{seq}`; notifikasi otomatis saat dibuat dan status berubah |
| Modul Kesiswaan/BK/Hubin/Kaprog | **Belum** (Fase 3) | Baru permission dan role; UI/API/tabel modul menyusul |
| Dashboard khusus 15 role | **Sebagian** | 4 dashboard role aktif; 6 role baru belum punya halaman khusus |
| Laporan & export | **Sebagian** | Report center + PDF/Excel sudah ada; laporan per role baru menyusul |
| Audit log & notifikasi | **Sudah** | Audit `WORKFLOW_TASK_CREATE` / `WORKFLOW_STATUS_UPDATE`; notifikasi internal otomatis untuk penerima tugas dan perubahan status |
| Rapat & program kerja | **Belum** | Tabel `meeting_agendas`, `meeting_minutes`, `school_programs`, `program_progress` sudah disiapkan, UI/API menyusul |

> **Migrasi produksi:** buka `/dashboard/admin/migrasi` sebagai Super Admin lalu jalankan migrasi. Tombol ini memanggil `POST /api/admin/migrate`, yang idempoten dan hanya menambahkan tabel/role/permission yang belum ada. Alternatif lain: jalankan `npm run db:init` dengan env Turso. Kode memiliki fallback aman jika `user_roles` belum ada, tetapi endpoint koordinasi memerlukan tabel workflow yang baru.

---

## 1. Prinsip sistem

1. **Satu aplikasi, satu database, satu autentikasi.** Tidak ada 15 aplikasi terpisah.
2. **Role bersifat tambahan (multi-role).** Satu user bisa memiliki beberapa role; permission digabung, bukan ditimpa.
3. **Permission dicek dua kali.** Frontend menyembunyikan menu, backend memeriksa ulang pada setiap route/API dan setiap query.
4. **Scope mengikat data.** Permission selaludisertai batas: seluruh sekolah / kelas binaan / kelas diampu / program keahlian / mata pelajaran / program kerja.
5. **Setiap aksi penting meninggalkan jejak.** Audit log untuk perubahan data, persetujuan, dan akses sensitif.
6. **Privasi bersifat hard rule.** Catatan konseling BK tidak pernah masuk laporan umum; Kepala Sekolah hanya menerima agregat.
7. **Tidak ada angka dummy.** Semua kartu dashboard dan laporan berasal dari query database nyata. Jika data belum ada, tampilkan keadaan kosong yang jujur (`Belum ada data`), bukan angka rekaan.

---

## 2. Diagram hubungan 15 role

```mermaid
graph TB
  subgraph PIMPINAN["Pimpinan & Pengawasan"]
    KS[3. Kepala Sekolah]
    WKS[4. Wakil Kepala Sekolah]
  end

  subgraph SISTEM["Tata Kelola Sistem & Administrasi"]
    SA[1. Super Admin]
    AS[2. Admin Sekolah]
    OP[9. Operator Administrasi]
  end

  subgraph AKADEMIK["Akademik & Pembelajaran"]
    KUR[10. Kurikulum]
    GURU[5. Guru]
    WK[6. Wali Kelas]
    KAPROG[15. Kaprog TKJ/TJKT, TSM, AKL]
  end

  subgraph PESERTA["Peserta Didik & Keluarga"]
    SIS[7. Siswa]
    ORT[8. Orang Tua]
  end

  subgraph PENDUKUNG["Layanan & Pendukung"]
    KES[11. Kesiswaan]
    BK[12. Bimbingan & Konseling]
    HUB[13. Hubin]
    ABS[14. Petugas Absen]
  end

  SA -->|menyediakan akun & permission| PIMPINAN
  SA -->|menyediakan akun & permission| SISTEM
  SA -->|menyediakan akun & permission| AKADEMIK
  SA -->|menyediakan akun & permission| PENDUKUNG

  AS -->|data master sekolah| KUR
  AS -->|data master sekolah| OP
  AS -->|data master sekolah| KAPROG
  OP -->|data siswa/guru terverifikasi| WK
  OP -->|data siswa/guru terverifikasi| ABS

  KUR -->|jadwal & pembagian tugas| GURU
  KUR -->|jadwal asesmen| WK
  KUR -->|rekap akademik| KS
  KUR -->|koordinasi program| KAPROG
  GURU -->|nilai, materi, tugas| SIS
  GURU -->|nilai & absensi kelas| WK
  GURU -->|laporan pembelajaran| KUR
  WK -->|rekap kelas & catatan| ORT
  WK -->|rujukan siswa| BK
  WK -->|pelanggaran & prestasi| KES
  WK -->|laporan kelas| WKS

  SIS -->|tugas & presensi| GURU
  SIS -->|izin| WK
  SIS -->|jurnal PKL| HUB
  ORT -->|izin anak| WK

  ABS -->|kehadiran & keterlambatan| WK
  ABS -->|kehadiran & keterlambatan| KES
  ABS -->|notifikasi ketidakhadiran| ORT
  ABS -->|laporan harian| KS

  KES -->|pembinaan & rujukan| BK
  KES -->|laporan kesiswaan| WKS
  BK -.->|agregat anonim hanya| KS
  BK -->|tindak lanjut pendampingan| WK

  HUB -->|mitra & penempatan PKL| KAPROG
  HUB -->|kesesuaian jadwal| KUR
  KAPROG -->|siswa siap PKL| HUB
  KAPROG -->|kompetensi & proyek| KS
  HUB -->|laporan kerja sama| KS

  WKS -->|koordinasi & pemeriksaan| KES
  WKS -->|koordinasi & pemeriksaan| HUB
  WKS -->|koordinasi & pemeriksaan| KUR
  WKS -->|laporan koordinasi| KS
  WKS -->|persetujuan delegasi| AS
```

### Batas kewenangan penting

| Role | Tidak boleh |
| --- | --- |
| Super Admin | Mengubah nilai, absensi, atau keputusan akademik tanpa kewenangan operasional resmi |
| Kepala Sekolah | Mengubah data operasional harian; membaca isi konseling pribadi |
| Wakil Kepala Sekolah | Memutuskan di luar delegasi yang ditetapkan |
| Guru | Mengakses kelas/mapel di luar penugasan; mengubah data konseling |
| Wali Kelas | Mengakses kelas binaan lain; mengubah nilai mata pelajaran |
| Siswa | Melihat data siswa lain |
| Orang Tua | Melihat data anak yang belum terverifikasi |
| Operator | Mengubah nilai, absensi, atau keputusan akademik |
| Kurikulum | Menginput nilai atas nama guru |
| Kesiswaan | Mengubah nilai atau isi konseling |
| BK | Menampilkan identitas klien pada laporan umum |
| Hubin | Mengubah data akademik siswa |
| Petugas Absen | Mengubah nilai atau data konseling |
| Kaprog | Mengubah data program keahlian lain tanpa kewenangan tambahan |

---

## 3. Matriks hak akses

**Kode:** `M` = manage penuh dalam scope · `A` = approve · `V` = view (sesuai scope) · `G` = view agregat/statistik only · `C` = create · `E` = edit · `X` = export/print · `–` = tidak ada akses.

| Modul / Data | SA | AS | KS | WKS | Guru | WK | Siswa | Ortu | OP | Kur | Kes | BK | Hubin | Absen | Kaprog |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Akun & role pengguna | M | V | – | – | – | – | – | – | C/E | – | – | – | – | – | – |
| Permission & menu | M | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| Pengaturan sistem & maintenance | M | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| Audit log & error log | M | V | G | – | – | – | – | – | – | – | – | – | – | – | – |
| Profil & identitas sekolah | V | M | V | V | V | V | V | V | E | V | V | V | V | V | V |
| Data siswa (administratif) | V | M | G | V | V* | M* | V** | V*** | M | V | V | V* | V* | V* | V* |
| Data guru | V | M | G | V | V** | V | V | – | M | V | – | – | V | V | V* |
| Kelas & jurusan | V | M | G | V | V* | V* | V* | V* | E | V | V | V* | – | V | V* |
| Tahun ajaran & semester | E | M | V | V | V | V | V | V | E | M | V | V | V | V | V |
| Kalender akademik | V | E | V | V | V | V | V | V | – | M | V | V | V | V | V |
| Jadwal pelajaran | V | V | G | V | V* | V* | V** | V*** | – | M | – | – | V* | – | V* |
| Materi & modul ajar | V | V | G | V | M* | V* | V* | V*** | – | V | – | – | – | – | V* |
| Tugas & asesmen | V | V | G | V | M* | V* | V*/C | V*** | – | M | – | – | – | – | V* |
| Nilai formatif & sumatif | – | – | G | G | M* | V* | V** | V*** | – | G | – | – | – | – | G* |
| Absensi & sesi QR | – | – | G | V | C* | V* | V** | V*** | – | – | V | – | – | M | V* |
| Koreksi presensi | – | – | G | A | – | E* | – | – | – | – | V | – | – | M | – |
| Izin siswa | – | V | G | V | V* | A* | C** | C*** | – | – | V | – | – | V | – |
| Pelanggaran & disiplin | – | V | G | V | C | V* | V** | V*** | – | – | M | V* | – | V | V* |
| Prestasi siswa | V | V | G | V | C | V* | V** | V*** | – | – | M | – | – | – | V* |
| Ekstrakurikuler & OSIS | – | V | G | V | V | V | V | V | – | – | M | V | – | – | V |
| Rujukan BK | – | – | – | – | C | C | C** | C*** | – | – | C | M | – | – | – |
| Catatan konseling | – | – | – | – | – | – | – | – | – | – | – | M | – | – | – |
| Laporan BK (agregat) | – | – | G | G | – | – | – | – | – | – | G | M | – | – | – |
| Mitra & kerja sama industri | V | V | G | V | – | – | V | – | – | V | – | – | M | – | V |
| PKL & jurnal industri | V | V | G | V | V* | V* | V** | V*** | – | V | – | – | M | – | V* |
| Alumni & tracer study | V | V | G | V | – | – | – | – | – | – | – | – | M | – | V |
| Surat masuk/keluar & arsip | V | M | G | A | – | – | – | – | M | – | – | – | V | – | – |
| Program kerja & laporan bagian | V | V | A | M | V | V | V | V | V | C | C | C | C | C | C |
| Persetujuan dokumen | V | V | A | A | – | – | – | – | – | – | – | – | – | – | – |
| Pusat Koordinasi Sekolah | V | V | V | M | V* | V* | – | – | V | V* | V* | V* | V* | V* | V* |
| Laporan sekolah (agregat) | G | G | M | M | – | – | – | – | G | G | G | G* | G | G | G* |
| Export PDF / Excel (X) | X | X | X | X | X* | X* | X** | X*** | X | X | X | X* | X | X | X* |

**Catatan scope:**
- `*` = hanya data yang menjadi tanggung jawabnya (kelas diampu, kelas binaan, program keahlian yang dipimpin, atau mapel yang diberikan).
- `**` = hanya data milik siswa itu sendiri.
- `***` = hanya data anak yang sudah diverifikasi hubungannya.
- `G*` = agregat tanpa identitas pribadi.

### Pola permission

```
<action>_<object>[_<scope>]
```

- Action: `view`, `create`, `edit`, `delete`, `approve`, `export`, `print`, `manage`.
- Object: `schedule`, `grade`, `attendance`, `student`, `teacher`, `material`, `assignment`, `discipline`, `counseling`, `internship`, `workflow_task`, dll.
- Scope: `own`, `assigned_class`, `homeroom`, `department`, `subject`, `program`, `school`, `aggregate`.

Contoh:
```
view_own_schedule
view_assigned_class
create_learning_material
create_assignment
edit_own_grade
view_student_attendance_homeroom
approve_student_permission_homeroom
view_department_reports
manage_users
manage_roles
manage_permissions
manage_system_settings
view_audit_logs
```

---

## 4. Diagram alur kerja antarbagian

### Alur 1 — Data siswa baru

```mermaid
sequenceDiagram
  participant OP as Operator
  participant AS as Admin Sekolah
  participant DB as Database
  participant WK as Wali Kelas
  participant G as Guru
  participant A as Petugas Absen
  participant K as Kaprog
  participant ORT as Orang Tua

  OP->>DB: Input siswa + kelas + jurusan + tahun ajaran
  OP->>DB: Buat akun siswa & akun orang tua, tautkan relasi
  DB->>DB: Generate kartu QR siswa
  OP->>AS: Ajukan verifikasi data penting
  AS->>DB: Verifikasi / minta perbaikan
  AS-->>OP: Status persetujuan + notifikasi
  DB-->>WK: Siswa masuk kelas binaan
  DB-->>G: Siswa masuk kelas diampu
  DB-->>A: QR aktif untuk sesi absensi
  DB-->>K: Siswa masuk program keahlian
  DB-->>ORT: Akun terverifikasi, data anak tampil
```

### Alur 2 — Absensi siswa

```mermaid
sequenceDiagram
  participant A as Petugas/Guru
  participant S as Siswa
  participant DB as Database
  participant WK as Wali Kelas
  participant KES as Kesiswaan
  participant ORT as Orang Tua
  participant KS as Kepala Sekolah

  A->>DB: Buat sesi absensi (kelas, mapel, waktu)
  S->>DB: Scan QR / presensi
  DB->>DB: Simpan waktu + status (hadir/telat/izin/alfa)
  DB->>DB: Deteksi presensi ganda
  DB-->>WK: Rekap harian kelas
  DB-->>KES: Data keterlambatan & ketidakhadiran
  DB-->>ORT: Notifikasi kehadiran anak
  DB-->>KS: Statistik kehadiran sekolah (agregat)
```

### Alur 3 — Pembelajaran dan nilai

```mermaid
sequenceDiagram
  participant KUR as Kurikulum
  participant G as Guru
  participant S as Siswa
  participant DB as Database
  participant WK as Wali Kelas
  participant KAP as Kaprog
  participant KS as Kepala Sekolah
  participant ORT as Orang Tua

  KUR->>DB: Jadwal + pembagian tugas guru
  G->>DB: Upload materi, buat tugas & asesmen
  DB-->>S: Materi & tugas muncul
  S->>DB: Kumpulkan tugas
  G->>DB: Periksa tugas, input nilai formatif/sumatif
  DB-->>WK: Rekap nilai kelas binaan
  DB-->>KAP: Rekap nilai program keahlian
  DB-->>KUR: Status kelengkapan input nilai
  DB-->>KS: Laporan akademik agregat
  DB-->>ORT: Nilai anak sesuai kebijakan
```

### Alur 4 — Pelanggaran dan pembinaan

```mermaid
sequenceDiagram
  participant G as Guru / Petugas Absen
  participant WK as Wali Kelas
  participant KES as Kesiswaan
  participant BK as BK
  participant KS as Kepala Sekolah
  participant ORT as Orang Tua

  G->>WK: Laporkan kejadian
  WK->>WK: Pemeriksaan awal + catatan kelas
  WK->>KES: Teruskan untuk pembinaan
  KES->>KES: Proses kedisiplinan + rekap pelanggaran
  alt Perlu pendampingan
    KES->>BK: Rujukan siswa
    BK->>BK: Konseling + tindak lanjut (rahasia)
    BK-->>WK: Status pendampingan (tanpa isi konseling)
  end
  KES-->>KS: Laporan statistik pelanggaran
  BK-->>KS: Laporan agregat BK tanpa identitas klien
  WK-->>ORT: Informasi relevan
```

### Alur 5 — Program kerja sekolah

```mermaid
sequenceDiagram
  participant KUR as Kurikulum
  participant KES as Kesiswaan
  participant HUB as Hubin
  participant KAP as Kaprog
  participant WKS as Wakil Kepala
  participant KS as Kepala Sekolah
  participant DB as Database

  KUR->>DB: Susun program kerja
  KES->>DB: Susun program kerja
  HUB->>DB: Susun program kerja
  KAP->>DB: Susun program kerja
  DB-->>WKS: Pengajuan masuk
  WKS->>DB: Periksa, koordinasi, minta perbaikan
  WKS-->>KS: Ajukan persetujuan
  KS->>DB: Setujui / tolak + arahan
  DB-->>KUR: Tugas pelaksanaan
  DB-->>KES: Tugas pelaksanaan
  DB-->>HUB: Tugas pelaksanaan
  DB-->>KAP: Tugas pelaksanaan
  loop Selama kegiatan
    DB->>DB: Catat progres, anggaran, dokumentasi
  end
  DB-->>KS: Laporan hasil akhir
```

### Alur 6 — PKL dan hubungan industri

```mermaid
sequenceDiagram
  participant HUB as Hubin
  participant KAP as Kaprog
  participant KUR as Kurikulum
  participant G as Guru Pembimbing
  participant S as Siswa
  participant IND as Pembimbing Industri
  participant KS as Kepala Sekolah

  HUB->>HUB: Input mitra & kerja sama (MoU/MoA)
  KAP->>HUB: Usulkan siswa siap PKL
  HUB->>KUR: Cek kesesuaian jadwal
  KUR-->>HUB: Konfirmasi jadwal
  HUB->>HUB: Penempatan siswa + dokumen
  HUB-->>G: Tugas pembimbingan
  S->>S: Isi jurnal PKL
  IND->>HUB: Evaluasi industri
  G->>HUB: Laporan pembimbingan
  HUB-->>KAP: Laporan PKL jurusan
  KAP-->>KS: Laporan program keahlian
  HUB-->>KS: Laporan akhir kerja sama
```

### Alur 7 — Permohonan izin siswa

```mermaid
sequenceDiagram
  participant S as Siswa / Orang Tua
  participant DB as Database
  participant WK as Wali Kelas
  participant A as Petugas Absen
  participant KES as Kesiswaan
  participant KS as Kepala Sekolah

  S->>DB: Ajukan izin (alasan, tanggal, lampiran)
  DB-->>WK: Tugas pemeriksaan
  WK->>DB: Setujui / tolak + catatan
  alt Disetujui
    DB-->>A: Status izin aktif
    A->>DB: Rekap kehadiran disesuaikan
    DB-->>KES: Rekap izin
    DB-->>KS: Laporan agregat
  else Ditolak
    DB-->>S: Notifikasi penolakan + alasan
  end
```

### Status alur kerja (umum)

```
Draft → Diajukan → Menunggu pemeriksaan → Perlu perbaikan
      → Disetujui / Ditolak → Dalam proses → Selesai → Diarsipkan
```

Setiap transisi status wajib:
1. Mencatat `workflow_history` (aktor, waktu, dari status, ke status, catatan).
2. Membuat notifikasi ke penerima berikutnya.
3. Menutup tugas lama dan membuka tugas lanjutan bila perlu.

---

## 5. Struktur database terintegrasi

### 5.1 Identitas, akses, dan tata kelola

| Tabel | Fungsi | Relasi kunci |
| --- | --- | --- |
| `users` | Satu akun untuk semua role | `id`, username, email, password_hash, `role` (utama), status, must_change_password |
| `roles` | 15 role sistem | `id`, `name`, `label`, `description` |
| `user_roles` | Multi-role user | `user_id → users`, `role → roles.name`, `scope_type`, `scope_id` |
| `permissions` | Daftar permission | `id`, `key`, `label`, `module` |
| `role_permissions` | Hak akses per role | `role_id → roles`, `permission_key → permissions.key` |
| `audit_logs` | Jejak perubahan penting | `user_id → users`, `action`, `module`, `entity_type`, `entity_id`, `detail`, `ip_address` |
| `notifications` | Notifikasi internal | `user_id → users`, `title`, `body`, `category`, `link`, `is_read` |

### 5.2 Data master

| Tabel | Fungsi | Relasi kunci |
| --- | --- | --- |
| `academic_years` | Tahun ajaran | `id`, name, is_active |
| `semesters` | Semester | `id`, `academic_year_id → academic_years` |
| `departments` | Jurusan/kompetensi internal | `id`, name, code |
| `department_members` | Anggota jurusan (guru/siswa) | `department_id → departments`, `user_id → users`, role |
| `programs` | Program keahlian untuk website publik | `id`, slug, nama, kompetensi, kurikulum, fasilitas, proyek, karier, sertifikasi |
| `classes` | Kelas | `id`, `academic_year_id`, `department_id`, `homeroom_teacher_id → users` |
| `subjects` | Mata pelajaran | `id`, name, `department_id`, kkm |
| `teachers` | Profil guru | `user_id → users`, nip, mapel pengampu |
| `students` | Profil siswa | `user_id`, `class_id → classes`, `department_id`, NIS, status |
| `parents` | Profil orang tua | `user_id → users`, phone, verified |
| `parent_student` | Relasi resmi anak–ortu | `student_id → students`, `parent_id → parents`, `relation`, `verified_at` |

### 5.3 Akademik & pembelajaran

| Tabel | Fungsi |
| --- | --- |
| `schedules` | Jadwal pelajaran per kelas/mapel/guru/hari/jam |
| `teacher_subjects` | Pembagian tugas mengajar (`teacher_id`, `subject_id`) |
| `learning_materials` | Materi, modul ajar, LKPD, bahan ajar |
| `assignments` | Tugas & asesmen |
| `assignment_submissions` | Pengumpulan tugas siswa |
| `grades` | Nilai per komponen (`student_id`, `subject_id`, `semester_id`, `component_id`, `score`) |
| `assessments` | Jadwal asesmen/ujian (direncanakan) |

### 5.4 Presensi & izin

| Tabel | Fungsi |
| --- | --- |
| `attendance_sessions` | Sesi absensi (kelas, mapel, petugas, waktu buka/tutup) |
| `attendance_records` | Presensi per siswa (`status`, `check_in_at`, QR token) |
| `attendance_corrections` | Koreksi presensi dengan alasan & persetujuan |
| `leave_requests` | Permohonan izin siswa/orang tua |

### 5.5 Kesiswaan, BK, dan prestasi

| Tabel | Fungsi |
| --- | --- |
| `discipline_records` | Pelanggaran & pembinaan |
| `student_achievements` | Prestasi siswa |
| `student_activities` | OSIS, ekstrakurikuler, kegiatan siswa |
| `student_guidance_referrals` | Rujukan siswa ke BK |
| `counseling_records` | Catatan konseling **rahasia**, akses hanya BK |

### 5.6 Hubin & PKL

| Tabel | Fungsi |
| --- | --- |
| `industry_partners` | Perusahaan mitra |
| `industry_agreements` | MoU/MoA |
| `internship_placements` | Penempatan siswa PKL |
| `internship_logs` | Jurnal PKL siswa |
| `internship_evaluations` | Evaluasi pembimbing sekolah & industri |
| `alumni` | Data alumni |
| `tracer_studies` | Hasil tracer study |

### 5.7 Koordinasi & workflow

| Tabel | Fungsi |
| --- | --- |
| `workflow_tasks` | Tugas/laporan/pengajuan dengan nomor referensi otomatis, pengirim, penerima, judul, deskripsi, lampiran, prioritas, deadline, status |
| `workflow_approvals` | Persetujuan berjenjang |
| `workflow_history` | Riwayat perubahan status |
| `coordination_messages` | Pesan koordinasi yang dibatasi role/bagian/kelas/program kerja |
| `meeting_agendas` | Agenda rapat |
| `meeting_minutes` | Notulen rapat + tindak lanjut |
| `school_programs` | Program kerja sekolah per bagian |
| `program_progress` | Progres, anggaran, dokumentasi program |

### 5.8 Administrasi & komunikasi

| Tabel | Fungsi |
| --- | --- |
| `school_letters` | Surat masuk/keluar |
| `administrative_documents` | Arsip dokumen sekolah |
| `parent_notifications` | Notifikasi resmi ke orang tua |
| `school_settings` | Identitas & konten website publik |
| `news`, `achievements`, `galleries`, `announcements` | CMS publik |

### 5.9 Aturan relasi

- Semua tabel transaksi memiliki `created_at`, `updated_at`, dan `deleted_at` (soft delete untuk data akademik).
- Data akademik tidak dihapus permanen tanpa prosedur & kewenangan.
- Satu entitas bisnis hanya disimpan di satu tabel sumber; tabel lain menyimpan `*_id`.
- `counseling_records` tidak boleh direferensikan oleh laporan umum.
- `workflow_tasks.reference_no` unik, dibuat otomatis dengan pola `KOOR/{tahun}/{sequence}`.

---

## 6. Desain 15 dashboard

Setiap dashboard menampilkan **data nyata** dari tabel di atas. Widget kosong menampilkan `Belum ada data`, bukan angka nol rekaan.

| # | Role | Widget utama | Sumber data |
| --- | --- | --- | --- |
| 1 | Super Admin | Total pengguna, aktif/nonaktif, aktivitas login, status backup, status server, error, audit log terbaru, pengaturan role | `users`, `audit_logs`, `sessions`, system status |
| 2 | Admin Sekolah | Statistik siswa & guru, kelas, jurusan, dokumen, surat masuk/keluar, pengumuman, kalender, kelengkapan administrasi | `students`, `teachers`, `classes`, `departments`, `school_letters`, `administrative_documents` |
| 3 | Kepala Sekolah | Statistik sekolah, grafik kehadiran siswa/guru, rekap nilai, pelanggaran, prestasi, agregat BK, program kerja, Hubin, tiap program keahlian, dokumen menunggu persetujuan, tindak lanjut | Agregat lintas tabel + `workflow_tasks` |
| 4 | Wakil Kepala Sekolah | Program kerja, status kegiatan, laporan bagian, agenda rapat, tindak lanjut, dokumen menunggu pemeriksaan, statistik kinerja | `school_programs`, `program_progress`, `meeting_agendas`, `workflow_tasks` |
| 5 | Guru | Jadwal hari ini, kelas diampu, mapel, absensi, tugas, nilai, materi, kalender, pengumuman, notifikasi | `schedules`, `teaching_assignments`, `assignments`, `grades` |
| 6 | Wali Kelas | Profil kelas, daftar siswa, kehadiran, rekap nilai, catatan perkembangan, pelanggaran, prestasi, permohonan izin, data orang tua, laporan kelas | `classes`, `students`, `attendance_records`, `grades`, `leave_requests` |
| 7 | Siswa | Jadwal hari ini, absensi hari ini, tugas mendatang, materi terbaru, nilai terbaru, pengumuman, kalender, status izin, kartu digital | Data milik sendiri (`student_id`) |
| 8 | Orang Tua | Profil anak, absensi, nilai, tugas, pengumuman, kalender, status izin, info wali kelas, laporan yang diizinkan | Data anak terverifikasi |
| 9 | Operator | Data belum lengkap, data perlu diperbaiki, siswa, guru, arsip, surat, pengajuan perubahan, rekap administrasi | `students`, `teachers`, `administrative_documents`, `workflow_tasks` |
| 10 | Kurikulum | Jadwal pelajaran, jadwal asesmen, pembagian tugas guru, kelengkapan perangkat ajar, rekap nilai, status input nilai, kalender, laporan pembelajaran | `schedules`, `teaching_assignments`, `assessments`, `learning_materials`, `grades` |
| 11 | Kesiswaan | Rekap pelanggaran, prestasi, kegiatan siswa, ekstrakurikuler, izin kegiatan, statistik kedisiplinan, laporan pembinaan | `discipline_records`, `student_achievements`, `student_activities` |
| 12 | BK | Jadwal konseling, permohonan layanan, agenda bimbingan, tindak lanjut, status pendampingan, rekap layanan | `student_guidance_referrals`, `counseling_records` (akses penuh hanya BK) |
| 13 | Hubin | Mitra industri, kerja sama aktif, MoU, siswa PKL, kunjungan industri, lowongan, alumni, tracer study, laporan kerja sama | `industry_partners`, `industry_agreements`, `internship_placements`, `alumni` |
| 14 | Petugas Absen | Absensi hari ini, belum hadir, terlambat, rekap kelas/jurusan, sesi aktif, koreksi, laporan harian | `attendance_sessions`, `attendance_records`, `attendance_corrections` |
| 15 | Kaprog | Siswa jurusan, guru produktif, program kerja, jadwal praktik, inventaris lab, kegiatan, proyek, PKL, kompetensi, laporan jurusan | Scope `department_id` yang dipimpin |

### Pusat Koordinasi Sekolah

Menu khusus untuk role yang berwenang (Kepala Sekolah, Wakil Kepala Sekolah, Admin Sekolah, dan koordinator bagian).

Fitur:
1. Tugas masuk
2. Tugas keluar
3. Laporan bagian
4. Pengajuan persetujuan
5. Permintaan data
6. Tindak lanjut
7. Agenda rapat
8. Catatan koordinasi
9. Notifikasi
10. Riwayat komunikasi

Pembatasan pesan: berdasarkan `recipient role`, `department_id`, `class_id`, dan `program_id`. Tidak ada pesan yang otomatis terlihat semua user.

---

## 7. Autentikasi dan penegakan permission

1. Login tunggal: username/email + password (bcrypt/Argon2), cookie session bertanda tangan.
2. Session memuat `user_id`; role dan permission **selalu diambil ulang dari database** pada setiap request (tidak dipercaya dari cookie).
3. Helper server `requirePermission(code, scope)` dipanggil di:
   - layout dashboard,
   - route handler API,
   - server action,
   - query layer (filter `WHERE department_id IN (...)` dll).
4. Frontend memakai permission yang sama untuk menyembunyikan menu dan tombol; ini hanya UX, bukan keamanan.
5. Untuk data sensitif (`counseling_records`, nilai, data orang tua), filter scope diterapkan sebelum data dikirim ke komponen.
6. Setiap penolakan akses dicatat di `audit_logs` dengan `action = 'access_denied'`.

---

## 8. Sistem laporan

| Laporan | Role | Batasan |
| --- | --- | --- |
| Akademik, kehadiran, kesiswaan, BK agregat, Hubin, program keahlian, program kerja, administrasi | Kepala Sekolah | BK hanya agregat tanpa identitas |
| Jadwal, pembagian tugas, rekap nilai, perangkat ajar, asesmen | Kurikulum | Sesuai tahun ajaran aktif |
| Pelanggaran, prestasi, kegiatan, ekstrakurikuler, pembinaan | Kesiswaan | Tanpa isi konseling |
| Statistik layanan, jumlah, kategori, tindak lanjut | BK | Tanpa identitas/isian konseling pribadi |
| Kerja sama, PKL, kunjungan industri, tracer study, alumni | Hubin | Sesuai periode |
| Kegiatan jurusan, praktik, inventaris, kompetensi, PKL | Kaprog | Hanya `department_id` sendiri |

Export **PDF** dan **Excel** hanya untuk role dengan permission `export_*` / `print_*`.

---

## 9. Roadmap implementasi

| Fase | Fokus | Keluaran |
| --- | --- | --- |
| 0 | Fondasi dokumen | Diagram role, matriks akses, alur kerja, struktur DB, desain dashboard |
| 1 | RBAC & data master | `user_roles`, `role_permissions`, `permissions`, scope enforcement, seed 15 role |
| 2 | Pusat Koordinasi | `workflow_tasks`, `workflow_approvals`, `workflow_history`, `coordination_messages`, notifikasi |
| 3 | Modul operasional | Akademik, absensi, kesiswaan, BK, Hubin, Kaprog, administrasi |
| 4 | Laporan & export | Laporan per role, PDF/Excel, agregat BK aman |
| 5 | Validasi | TypeScript, build, smoke test, audit dependency, verifikasi produksi |

> Eksekusi bertahap; setiap fase harus lolos validasi sebelum fase berikutnya. Tidak ada menu yang hanya menjadi placeholder tanpa fungsi.
