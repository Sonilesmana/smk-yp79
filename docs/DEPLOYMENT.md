# Deployment: GitHub + Turso + Vercel

Repository yang dipakai: **https://github.com/Sonilesmana/smk-yp79**

## Status deploy aktual

| Item | Nilai |
| --- | --- |
| GitHub | `Sonilesmana/smk-yp79`, branch `main`, commit awal `914ff80` |
| Vercel project | `slp-roject1/smk-yp79` |
| Production URL | https://smk-yp79.vercel.app |
| Deployment produksi | Otomatis dari `main` setiap push (Vercel Git integration) |
| Database | Turso `smk-yp79-prod` (Tokyo) |
| Vercel Functions | Region `hnd1` (Tokyo) melalui `vercel.json` |
| Environment | `SESSION_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `NEXT_PUBLIC_SITE_URL` |
| Framework preset | `nextjs` |
| Render publik | Static + ISR 5 menit, cache data bertag `public-content` |
| Git connection | Terhubung; `main` adalah production branch |
| Deployment Protection | SSO protection dimatikan agar website publik bisa diakses |
| Verifikasi | Semua halaman publik, detail berita, `robots.txt`, dan `sitemap.xml` merespons `200`; dashboard tanpa login `307` ke `/login`; API laporan tanpa login `401` |

> Akun admin produksi masih memakai password awal `Admin123!`. Segera ganti setelah login pertama.

## 1. Siapkan repository GitHub

Git CLI tersedia secara portabel di mesin ini. Jika Git belum ada di `PATH`, sesuaikan path berikut:

```powershell
$git = 'C:\Users\Soni Lesmana\AppData\Local\Temp\opencode\mingit\cmd\git.exe'
& $git init -b main
& $git add .
& $git commit -m "Lengkapi website & sistem manajemen SMK YP 79 Majalaya"
& $git remote add origin https://github.com/Sonilesmana/smk-yp79.git
& $git push -u origin main
```

`.env.local`, `data/`, `node_modules/`, `.next/`, dan `*.tsbuildinfo` sudah ada di `.gitignore` dan **tidak boleh** ikut ter-commit.

## 2. Siapkan database Turso

1. Masuk ke [turso.tech](https://turso.tech).
2. Buat database, misalnya `smk-yp79-prod`.
3. Buat auth token untuk database tersebut (pilih token produksi).
4. Salin nilai:

| Nilai | Contoh |
| --- | --- |
| `TURSO_DATABASE_URL` | `libsql://smk-yp79-prod-<org>.turso.io` |
| `TURSO_AUTH_TOKEN` | token dari dashboard Turso |

Jika memakai CLI:

```bash
turso auth signup      # atau: turso auth login
turso db create smk-yp79-prod
turso db tokens create smk-yp79-prod
turso db show smk-yp79-prod --url
```

## 3. Isi skema & seed ke database produksi

Dari folder project, isi `.env.local` dengan nilai Turso, lalu jalankan:

```bash
npm run db:init
```

Perintah ini membuat seluruh tabel dan data placeholder. Setelah itu, `.env.local` lokal bisa dikembalikan ke mode SQLite untuk development. Jangan commit file ini.

Jika secret Turso tidak bisa ditarik ke lokal, lakukan deploy dulu lalu buka `/dashboard/admin/migrasi` sebagai Super Admin dan jalankan migrasi. Endpoint `POST /api/admin/migrate` menjalankan DDL idempoten yang sama untuk menambahkan `user_roles`, 6 role baru, 61 permission, dan tabel koordinasi pada database produksi.

> Vercel filesystem bersifat ephemeral. Produksi **wajib** memakai Turso, bukan file SQLite lokal.

## 4. Deploy di Vercel

Vercel CLI sudah terpasang global dan terautentikasi sebagai `sonilesmana`. Project sudah di-link ke `slp-roject1/smk-yp79` dan terhubung dengan repository GitHub.

```bash
vercel link --yes --project smk-yp79
vercel git connect https://github.com/Sonilesmana/smk-yp79.git
vercel project update --framework nextjs --auto-detect build-command --auto-detect output-directory --yes
```

> Framework preset harus `nextjs`. Saat preset masih `other`, Vercel mengira output directory adalah `public` sehingga semua halaman mengembalikan `404`. Setelah preset diperbaiki dan di-deploy ulang, halaman berjalan normal.

Pilih/team dan project yang sesuai, lalu set environment variable untuk produksi:

```bash
vercel env add SESSION_SECRET production
vercel env add TURSO_DATABASE_URL production
vercel env add TURSO_AUTH_TOKEN production
vercel env add NEXT_PUBLIC_SITE_URL production
```

Generate `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Deploy:

```bash
vercel --prod
```

Nilai `NEXT_PUBLIC_SITE_URL` harus berupa URL final, misalnya `https://smk-yp79.vercel.app`. Jika memakai domain sendiri, ubah nilai ini lalu deploy ulang.

## 5. Verifikasi setelah deploy

1. Buka URL produksi dan cek halaman publik: Beranda, Profil, Program Keahlian, Akademik, Berita, Prestasi, Galeri, PPDB, Kontak.
2. Buka `/login`, masuk dengan `admin` / `Admin123!`, lalu **segera ganti password**.
3. Buka **Pengaturan Website** dan hapus semua teks berprefix `[Contoh]`.
4. Isi data master melalui modul administrasi; jangan biarkan data placeholder tampil sebagai data resmi.
5. Edit konten program keahlian yang tampil di website melalui **Data Master → Program Keahlian (Website)**, bukan menu Jurusan/Kompetensi internal.
6. Cek satu dashboard per peran yang tersedia, jadwal, absensi, nilai, e-learning, CMS, PPDB admin, notifikasi, portal orang tua, laporan, dan **Pusat Koordinasi Sekolah** (buat satu tugas uji lalu hapus/arsipkan).
7. Pastikan `robots.txt` dan `sitemap.xml` dapat diakses.

## Optimasi performa produksi

- Semua halaman publik memakai ISR `revalidate = 300`; data dari Turso dibungkus `unstable_cache` dengan tag `public-content`.
- Setelah settings, CMS, data master, PPDB, pengguna, atau presensi berubah, route handler memanggil `revalidateTag("public-content", { expire: 0 })` dan `revalidatePath(...)` agar konten baru langsung terlihat.
- Detail berita dan program memakai `generateStaticParams`; halaman baru tetap bisa dibuka lewat dynamic params.
- `next/font/google` menyajikan Plus Jakarta Sans dari domain sendiri sehingga tidak ada request CSS font eksternal yang memblokir render.
- `vercel.json` mengatur `regions: ["hnd1"]` agar function berada di Tokyo, dekat dengan Turso `aws-ap-northeast-1`.
- Hasil ukur setelah cache hangat: TTFB halaman publik sekitar **0,25–0,42 detik**. Request pertama setelah deploy dapat lebih lambat karena cold start.

## Setup agen Vercel (opsional, sudah dilakukan di mesin ini)

Playbook resmi: <https://vercel.com/get-started.md>

```bash
vercel --version
vercel whoami
opencode plugin add github:vercel/vercel-plugin
```

Status di mesin ini:

- Vercel CLI `68.0.0`, terautentikasi sebagai `sonilesmana`.
- Plugin `github:vercel/vercel-plugin` terpasang global di `~/.config/opencode/opencode.json`.
- MCP `vercel` juga terdaftar eksplisit secara global dengan endpoint `https://mcp.vercel.com`.
- Jika `opencode mcp list` masih menampilkan `needs authentication`, buka `/mcps`, pilih `vercel`, lalu ulangi OAuth dan restart OpenCode. Status koneksi tidak diklaim terverifikasi dari sesi ini.

## Catatan penting

- Jangan pernah commit `.env.local`, token Turso, atau file database.
- Semua perubahan penting dicatat di `audit_logs`; periksa setelah konfigurasi awal.
- Notifikasi email/WhatsApp belum aktif sampai provider resmi dan API key dikonfigurasi.
- Unggahan file dan scanner kamera belum diaktifkan.
