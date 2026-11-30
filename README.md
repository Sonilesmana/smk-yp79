# SMK YP 79 Majalaya — Website & Sistem Manajemen Sekolah

Satu aplikasi Next.js untuk website publik sekaligus portal manajemen sekolah: berita, galeri, PPDB, autentikasi, RBAC, dashboard per peran, jadwal, absensi QR manual, nilai, e-learning, CMS, notifikasi, portal orang tua, dan laporan.

> **Status implementasi: Tahap 1–5 selesai, tervalidasi lokal, dan sudah deploy produksi.** Build produksi, typecheck, audit dependensi, smoke test runtime 72/72 pemeriksaan, serta verifikasi produksi di Vercel lolos. Lihat [DEPLOYMENT.md](docs/DEPLOYMENT.md).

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

**Dashboard & manajemen:** Ringkasan, dashboard per peran, Manajemen Pengguna, Pengaturan Website, Audit Log, dan Data Master (Tahun Ajaran, Semester, Program Keahlian, Kelas, Guru, Siswa, Orang Tua, Mata Pelajaran) dengan pencarian, pagination, CRUD, import/export Excel, pembuatan akun, dan kartu QR siswa.

**Akademik:** Jadwal pelajaran dengan deteksi bentrok kelas/guru, sesi absensi dengan kode unik, check-in manual memakai kode sesi + token QR, koreksi presensi, komponen nilai dengan batas bobot 100%, input nilai massal, ringkasan nilai berbobot, materi, tugas, pengumpulan tugas oleh siswa, dan penilaian.

**Integrasi:** CMS Berita/Prestasi/Galeri/Pengumuman, tinjauan & verifikasi PPDB admin, penerimaan pendaftar menjadi siswa, notifikasi internal, relasi orang tua–siswa, portal orang tua, dashboard eksekutif, ekspor Excel/PDF, dan audit log untuk aksi penting.

**Keamanan:** Validasi Zod, sanitasi HTML, permission dicek di server, password di-hash, rate limit login/PPDB, upload tidak diaktifkan, tidak ada secret di frontend, dan histori perubahan tercatat.

## Batasan yang disengaja

- Tidak ada unggahan file; `file_url` pada materi/tugas/pengumpulan hanya menerima URL http(s) atau path teks.
- Tidak ada scanner kamera; presensi QR memakai input manual kode sesi dan token QR.
- Tidak ada notifikasi email/WhatsApp; notifikasi hanya muncul di portal.
- `ppdb_documents` bisa dibaca di admin, tetapi formulir publik belum mengunggah berkas.
- PDF berisi tabel data mentah dan judul/tanggal; tidak ada grafik/tanda tangan.

## Deploy aktual

- GitHub: https://github.com/Sonilesmana/smk-yp79
- Vercel: https://smk-yp79.vercel.app
- Database produksi: Turso `smk-yp79-prod`
- Git repository sudah terhubung ke Vercel (branch `main` → production).
- Environment variable produksi: `SESSION_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `NEXT_PUBLIC_SITE_URL`.
- Halaman publik dapat diakses tanpa login Vercel; dashboard tetap dilindungi oleh autentikasi aplikasi.

Verifikasi produksi: Beranda, Berita, dan `robots.txt` merespons `200`; login admin, dashboard admin, dan ringkasan laporan juga `200`.

Detail lengkap ada di [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Dokumentasi

- [Arsitektur sistem](docs/ARCHITECTURE.md)
- [Database & relasi](docs/DATABASE.md)
- [Deployment GitHub + Vercel](docs/DEPLOYMENT.md)
- [Panduan administrator](docs/USER_GUIDE.md)
