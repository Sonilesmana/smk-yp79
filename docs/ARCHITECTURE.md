# Arsitektur Sistem

## Prinsip

1. **Satu aplikasi, satu database.** Website publik dan dashboard memakai backend dan database yang sama.
2. **Server adalah otoritas.** Semua hak akses dicek ulang di server component / route handler. Frontend hanya menyesuaikan tampilan.
3. **Data contoh bukan data resmi.** Seed diberi prefix `[Contoh]` dan flag `is_placeholder = 1`.
4. **Bertahap.** Setiap tahap menghasilkan fitur yang bisa diuji sebelum tahap berikutnya.

## Layer

```
Browser
  ↓ (server component / fetch JSON)
Route Handler (API) ── validasi Zod ── getCurrentUser + hasPermission
  ↓
Service layer (src/lib/services, src/lib/admin, src/app/api/**/_shared)
  ↓
Data layer (src/lib/db.ts) ── query libSQL
  ↓
SQLite file (dev) / Turso (prod)
```

Komponen reusable ada di `src/components`. Tipe bersama di `src/types`.

## Autentikasi & RBAC

- Password di-hash dengan bcrypt (salt 12).
- Session berupa JWT HS256 di cookie `httpOnly`, `secure` saat produksi, `sameSite=lax`, berlaku 7 hari.
- Kunci penandatanganan berasal dari `SESSION_SECRET`; aplikasi produksi menolak berjalan tanpa secret.
- Pembatasan percobaan login: 5 kali gagal per akun → kunci 15 menit; 20 gagal per IP → kunci 15 menit.
- 15 peran: 9 peran awal ditambah Kurikulum, Kesiswaan, BK, Hubin, Petugas Absen, dan Kaprog.
- Multi-role: `users.role` tetap peran utama; peran tambahan disimpan di `user_roles`. Guard memakai `hasAnyPermission(user.roles, ...)`.
- Permission granular (61 key, mis. `students.view`, `grades.manage`, `reports.export`, `coordination.manage`, `counseling.manage`) didefinisikan di `src/lib/rbac.ts` dan diseeded ke tabel `permissions` / `role_permissions`.
- Relasi orang tua–siswa wajib diverifikasi admin (`parent_student.verified_at`) sebelum data anak tampil.
- Nilai dan data akademik hanya dapat diakses melalui endpoint privat; halaman publik tidak menampilkan data tersebut.

## Keputusan teknis

| Topik | Keputusan | Alasan |
| --- | --- | --- |
| Backend | Next.js Route Handler | PHP/Composer/MySQL tidak tersedia; target serverless Vercel |
| Database | libSQL (file lokal) / Turso (cloud) | Kode yang sama untuk dev & prod, tanpa server DB yang dikelola sendiri |
| ORM | Tidak ada, SQL eksplisit + helper | Skema relasional transparan, mudah diaudit |
| Upload | Tidak diaktifkan | Perlu storage persisten (mis. Vercel Blob); `file_url` menerima URL/path teks |
| Email/WhatsApp | Tidak aktif | Tidak ada API key; notifikasi hanya internal |
| Export | ExcelJS + PDFKit | Excel untuk data master/laporan; PDF untuk tabel ringkas |

## Peta jalan

### Tahap 1 — Fondasi ✅
Project, skema DB + seed, website publik, login + RBAC, dashboard per peran, pengaturan website, audit log, PPDB & kontak.

### Tahap 2 — Administrasi ✅
Data siswa, guru, orang tua, kelas, program keahlian, tahun ajaran, semester, dan mata pelajaran. Satu registry resource (`src/lib/admin/resources.ts`) dipakai bersama oleh halaman, validasi, CRUD, pilihan referensi, import, dan export Excel. Tersedia pencarian, pagination, generate akun (massal/per data), dan kartu QR siswa.

### Tahap 3 — Akademik ✅
Jadwal dengan deteksi bentrok, sesi absensi + check-in manual kode/token QR, koreksi presensi, komponen nilai berbobot, input nilai massal, ringkasan nilai, materi, tugas, pengumpulan, dan penilaian.

### Tahap 4 — Integrasi ✅
CMS berita/prestasi/galeri/pengumuman, PPDB admin + penerimaan siswa, notifikasi internal, relasi orang tua–siswa, portal orang tua, dashboard eksekutif, ekspor Excel/PDF, dan audit log lintas modul.

### Tahap 5 — QA & Deployment ✅
`npm run db:init` idempotent, `npm run typecheck`, `npm run build`, `npm audit`, dan `npm run smoke` (72/72 pemeriksaan) lolos. Deploy produksi sudah berjalan di Vercel dengan database Turso; detail dan verifikasinya ada di [DEPLOYMENT.md](DEPLOYMENT.md).

### Tahap 6 — Sistem 15 Role & Koordinasi (berjalan)
Fase 1–2 selesai: 15 role, 61 permission, multi-role, Pusat Koordinasi Sekolah, workflow + notifikasi otomatis, dan migrasi idempoten untuk produksi. Rancangan lengkap ada di [SISTEM-15-ROLE.md](SISTEM-15-ROLE.md). Fase berikutnya: modul Kesiswaan/BK/Hubin/Kaprog dan dashboard khusus per role.

## Pengujian

`scripts/smoke-test.mjs` menjalankan alur end-to-end terhadap server yang sudah berjalan:

- autentikasi admin/siswa/guru/orang tua,
- CRUD data master dan jadwal + bentrok 409,
- sesi absensi, check-in, dan presensi,
- komponen nilai, input massal, dan ringkasan berbobot,
- materi, tugas, pengumpulan oleh siswa, penilaian,
- CMS, PPDB publik + verifikasi + penerimaan,
- notifikasi, portal anak, laporan, ekspor Excel/PDF,
- penolakan `401`/`403` untuk akses tanpa hak.

Semua data uji memakai prefiks `[UJI]` dan dihapus di blok `finally`. Akun admin bawaan sengaja tidak ikut dihapus.

## Catatan keamanan yang sudah diterapkan

- Validasi input dengan Zod di seluruh API publik dan admin.
- Sanitasi HTML konten berita; pengumuman dibersihkan menjadi teks.
- Tidak ada secret/API key di frontend.
- Semua perubahan penting dicatat di `audit_logs`.
- Endpoint akademik bersifat privat; halaman publik hanya menampilkan informasi umum.
- Nama tabel/kolom SQL pada modul data master berasal dari registry Server-side, bukan dari parameter user; input user hanya berupa nilai yang di-bind.
- Token QR siswa unik; check-in memverifikasi siswa terdaftar di kelas sesi.

## Yang belum ada (dan sengaja tidak diklaim)

- Unggahan file/berkas PPDB.
- Scanner QR berbasis kamera; input manual kode sesi + token QR sudah tersedia.
- Notifikasi eksternal (email/WhatsApp/SMS).
- Grafik interaktif; laporan memakai ringkasan angka dan bar chart CSS sederhana.
- Tanda tangan digital dan analisis lanjutan pada PDF.
- Tombol dekoratif tanpa aksi tidak dipasang; menu sidebar hanya menuju halaman yang sudah ada.
