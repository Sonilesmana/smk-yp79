# SMK YP 79 Majalaya — Website & Sistem Manajemen Sekolah

Satu aplikasi Next.js untuk website publik sekaligus portal manajemen sekolah: berita, galeri, PPDB, autentikasi, RBAC, dashboard per peran, jadwal, absensi QR manual, nilai, e-learning, CMS, notifikasi, portal orang tua, dan laporan.

> **Status implementasi: Tahap 1–5 selesai, fondasi sistem 15 role (Fase 1–2) ditambahkan, tervalidasi lokal, dan sudah deploy produksi.** Build produksi, typecheck, audit dependensi, smoke test runtime 88/88 pemeriksaan, serta verifikasi produksi di Vercel lolos. Halaman publik memakai cache/ISR, dan fungsi produksi ditempatkan di region Tokyo agar dekat dengan database Turso. Lihat [DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Kenapa tidak Laravel + MySQL?

Mesin pengembangan tidak memiliki PHP, Composer, maupun MySQL, dan target deployment adalah Vercel (serverless). Stack yang dipakai:

| Kebutuhan | Implementasi |
| --- | --- |
| Frontend + backend | Next.js 16 (App Router), TypeScript, Tailwind CSS |
| Database relasional | libSQL/SQLite (lokal) → Turso (produksi), skema SQL sama |
| Autentikasi | Cookie session bertanda tangan (jose), password di-hash bcrypt |
| Hak akses | Cek permission di server pada setiap route/API |
| Excel & PDF | ExcelJS dan PDFKit |
| Deploy | GitHub → Vercel, variabel lingkungan untuk DB & secret |

Tidak ada data resmi sekolah yang dikarang. Seluruh konten awal adalah **placeholder** berlabel `[Contoh]` dan dapat diubah melalui **Dashboard → Pengaturan Website** serta modul CMS.

## Menjalankan secara lokal

```bash
npm install
cp .env.example .env.local
npm run db:init
npm run dev
```

Buka `http://localhost:3000`.

Akun awal:

- Username: `admin`
- Password: `Admin123!`

Password akun awal sengaja ditandai `must_change_password = 1`. Ubah melalui dashboard sebelum dipakai produksi.

Perintah lain:

```bash
npm run typecheck   # cek tipe TypeScript
npm run build       # build produksi
npm run db:init     # buat skema + seed (idempotent)
npm run smoke       # uji runtime (server harus berjalan; data uji dibersihkan otomatis)
```

## Fitur yang sudah berfungsi

**Publik:** Beranda, Profil, Program Keahlian (+ detail), Akademik, Berita (+ detail), Prestasi, Galeri (lightbox), PPDB (form tersimpan ke DB), Kontak (pesan tersimpan ke DB), Login, Lupa Password, `robots.txt`, dan `sitemap.xml`.

**Dashboard & manajemen:** Ringkasan, dashboard per peran, Manajemen Pengguna, Pengaturan Website, Audit Log, dan Data Master (Tahun Ajaran, Semester, Program Keahlian Website, Jurusan/Kompetensi, Kelas, Guru, Siswa, Orang Tua, Mata Pelajaran) dengan pencarian, pagination, CRUD, import/export Excel, pembuatan akun, dan kartu QR siswa. Konten Program Keahlian yang tampil di website diedit melalui **Data Master → Program Keahlian (Website)**.

**Akademik:** Jadwal pelajaran dengan deteksi bentrok kelas/guru, sesi absensi dengan kode unik, check-in manual memakai kode sesi + token QR, koreksi presensi, komponen nilai dengan batas bobot 100%, input nilai massal, ringkasan nilai berbobot, materi, tugas, pengumpulan tugas oleh siswa, dan penilaian.

**Integrasi:** CMS Berita/Prestasi/Galeri/Pengumuman, tinjauan & verifikasi PPDB admin, penerimaan pendaftar menjadi siswa, notifikasi internal, relasi orang tua–siswa, portal orang tua, dashboard eksekutif, ekspor Excel/PDF, dan audit log untuk aksi penting.

**Sistem 15 role:** 15 role dengan multi-role dan 61 permission, Pusat Koordinasi Sekolah (`/dashboard/koordinasi`) untuk tugas/permintaan data/laporan dengan nomor referensi otomatis, pesan, riwayat status, persetujuan berjenjang, dan notifikasi otomatis. Migrasi idempoten untuk produksi tersedia di `/dashboard/admin/migrasi` (Super Admin). Rancangan lengkap ada di [SISTEM-15-ROLE.md](docs/SISTEM-15-ROLE.md).

**Keamanan:** Validasi Zod, sanitasi HTML, permission dicek di server, password di-hash, rate limit login/PPDB, upload tidak diaktifkan, tidak ada secret di frontend, dan histori perubahan tercatat.

## Optimasi performa

- Halaman publik dirender statis dengan ISR 5 menit, bukan SSR `force-dynamic`.
- Kueri database publik dibungkus cache bertag `public-content`; admin memicu revalidasi tag dan path setelah perubahan settings, CMS, data master, PPDB, pengguna, atau presensi.
- Detail berita dan program keahlian dipre-render melalui `generateStaticParams`; slug baru tetap dapat dirender saat pertama kali dibuka.
- Font Plus Jakarta Sans dimuat mandiri lewat `next/font` sehingga tidak ada CSS Google Fonts yang memblokir render.
- `vercel.json` menempatkan Vercel Functions di `hnd1` (Tokyo), satu region dengan database Turso produksi.
- Pengukuran setelah cache hangat: TTFB halaman publik sekitar **0,25–0,42 detik** dari lokasi pengujian. Request pertama setelah deploy masih lebih lambat karena cold start.

## Batasan yang disengaja

- Tidak ada unggahan file; `file_url` pada materi/tugas/pengumpulan hanya menerima URL http(s) atau path teks.
- Tidak ada scanner kamera; presensi QR memakai input manual kode sesi dan token QR.
- Tidak ada notifikasi email/WhatsApp; notifikasi hanya muncul di portal.
- `ppdb_documents` bisa dibaca di admin, tetapi formulir publik belum mengunggah berkas.
- PDF berisi tabel data mentah dan judul/tanggal; tidak ada grafik/tanda tangan.

## Deploy aktual

- GitHub: https://github.com/Sonilesmana/smk-yp79
- Vercel: https://smk-yp79.vercel.app
- Database produksi: Turso `smk-yp79-prod` (Tokyo)
- Git repository sudah terhubung ke Vercel (branch `main` → production).
- Vercel Functions: region `hnd1` (Tokyo) melalui `vercel.json`.
- Environment variable produksi: `SESSION_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `NEXT_PUBLIC_SITE_URL`.
- Halaman publik dapat diakses tanpa login Vercel; dashboard tetap dilindungi oleh autentikasi aplikasi.

Verifikasi produksi: Beranda, Berita, Profil, Program Keahlian, detail berita, Prestasi, Galeri, PPDB, Kontak, `robots.txt`, dan `sitemap.xml` merespons `200`. `/dashboard/admin` tanpa login mengarah ke `/login`, dan `/api/reports/summary` tanpa login merespons `401`. Login admin, dashboard admin, dan ringkasan laporan tetap berfungsi.

Detail lengkap ada di [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Dokumentasi

- [Arsitektur sistem](docs/ARCHITECTURE.md)
- [Sistem 15 role & koordinasi](docs/SISTEM-15-ROLE.md)
- [Database & relasi](docs/DATABASE.md)
- [Deployment GitHub + Vercel](docs/DEPLOYMENT.md)
- [Panduan administrator](docs/USER_GUIDE.md)
