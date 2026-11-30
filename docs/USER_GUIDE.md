# Panduan Administrator

## Masuk

1. Buka `/login`.
2. Masukkan username atau email dan password.
3. Setelah berhasil, Anda diarahkan ke dashboard sesuai peran.

Akun awal: `admin` / `Admin123!`. Ganti password sebelum digunakan produksi.

Jika 5 kali login gagal, akun dikunci 15 menit. Hubungi administrator lain atau tunggu hingga batas waktu berakhir.

## Ringkasan dashboard

Halaman `/dashboard` menampilkan jumlah siswa, guru, kelas, pengguna, kehadiran hari ini, pendaftar PPDB, berita, serta aktivitas terbaru dari audit log. Semua angka berasal dari database, bukan angka statis.

Jika database masih berisi data contoh, angka siswa/guru akan bernilai `0` dan ditandai dengan keterangan bahwa data belum diimpor.

## Mengubah konten website

1. Buka **Dashboard → Pengaturan Website**.
2. Ubah field yang masih berisi teks `[Contoh]`: identitas sekolah, sejarah, visi, misi, tujuan, alamat, telepon, email, media sosial, dan informasi PPDB.
3. Klik **Simpan Pengaturan**.

Perubahan langsung tampil di website publik karena halaman dirender dari database. Untuk berita, prestasi, galeri, dan pengumuman, gunakan menu **Konten & PPDB**.

## Mengelola data master

Menu **Data Master** berisi: Tahun Ajaran, Semester, Program Keahlian, Kelas, Data Guru, Data Siswa, Data Orang Tua, dan Mata Pelajaran.

Pada setiap halaman:

1. Gunakan kolom **Cari** dan tombol **Segarkan**. Tabel menampilkan 10 baris per halaman.
2. Klik **Tambah** untuk membuat data baru, atau ikon pensil untuk mengubah data. Field bertanda `*` wajib diisi; pilihan referensi berasal dari data yang sudah ada.
3. Klik ikon keranjang untuk menghapus. Data siswa dan guru dihapus secara *soft delete*; data lain dihapus permanen.
4. Setiap perubahan tercatat di **Audit Log**.

### Import & export Excel

- **Export** mengunduh `.xlsx` yang juga berfungsi sebagai template. Ekspor memerlukan permission `reports.export`.
- **Import** menerima file `.xlsx` maksimal 5 MB dan hingga 2.000 baris. Header boleh memakai label field atau kunci field.
- Baris yang gagal validasi dilewati; jumlah baris berhasil/gagal ditampilkan setelah proses.
- Duplikat kode/NIS/email dan referensi yang tidak ditemukan menyebabkan baris ditolak. Sebaiknya export dulu, lalu tambahkan baris baru pada file tersebut.

### Membuat akun login

- Untuk Data Siswa, Data Guru, dan Data Orang Tua, ikon kunci membuat akun untuk data tersebut. Tombol **Buat Akun Massal** membuat akun untuk semua data yang belum memiliki akun.
- Akun baru memakai password acak dan ditandai `must_change_password = 1`.
- Daftar username/password hanya ditampilkan sekali pada dialog setelah proses. Salin dan sampaikan melalui kanal resmi sekolah; jangan simpan di tempat publik.

### Kartu QR siswa

Pada **Data Siswa**, ikon QR menampilkan PNG berisi token unik siswa. Token dipakai bersama kode sesi absensi melalui halaman **Absensi → Presensi**. Input masih manual: belum ada pemindaian kamera.

## Akademik

### Jadwal pelajaran

Menu **Akademik → Jadwal Pelajaran**:

- pilih kelas, mapel, guru, hari (Senin–Sabtu), jam mulai/selesai, tahun ajaran, semester, dan ruang;
- sistem menolak jadwal yang bentrok untuk kelas atau guru yang sama pada hari dan tahun ajaran yang sama (`409`);
- gunakan filter untuk mencari jadwal per kelas, guru, hari, semester, atau kata kunci.

### Absensi

1. Buka **Absensi → Sesi Absensi**, lalu buat sesi: kelas, mapel, tanggal, jam mulai, durasi (5–240 menit), dan mode.
2. Sesi mendapat kode unik 8 karakter. Sesi otomatis kedaluwarsa sesuai durasi.
3. Buka **Absensi → Presensi**, masukkan kode sesi dan token QR siswa. Check-in ≤10 menit setelah jam mulai dicatat `present`, setelahnya `late`.
4. Halaman rekap sesi menampilkan presensi dan memungkinkan koreksi status (`present`, `late`, `sick`, `permit`, `absent`) oleh pengguna berhak.

### Nilai

1. Buka **Akademik → Nilai**.
2. Pilih tahun ajaran, semester, mapel, dan kelas.
3. Tambah komponen nilai (misalnya Tugas, UTS, UAS) dengan bobot. Total bobot tidak boleh lebih dari 100%.
4. Isi nilai per siswa pada tabel, lalu klik **Simpan Nilai**. Kolom ringkasan menampilkan nilai akhir berbobot.

### E-learning

Menu **Akademik → E-learning** memiliki tiga tab:

- **Materi**: judul, deskripsi, tautan file, mapel, kelas, dan tahun/semester.
- **Tugas**: judul, instruksi, tenggat, nilai maksimal, dan batas ukuran/ jenis file.
- **Pengumpulan**: daftar kiriman siswa dengan form penilaian (skor, masukan, status `graded`/`returned`).

Siswa mengumpulkan tugas melalui **Dashboard Siswa → Tugas**. File tidak diunggah; siswa memasukkan URL atau path teks. Pengumpulan setelah tenggat ditandai `[Terlambat]` pada catatan.

## Konten & PPDB

### CMS

- **Berita**: slug otomatis dari judul, ringkasan, konten HTML yang disanitasi, thumbnail, kategori, SEO, status draft/published, dan flag placeholder.
- **Prestasi**: judul, kategori, pencapaian, kegiatan, tingkat, tanggal, deskripsi, dan gambar.
- **Galeri**: album + gambar dengan caption dan urutan.
- **Pengumuman**: judul, isi teks, audiens, waktu mulai/selesai, prioritas, dan status publish.

Perubahan berita/prestasi/galeri langsung tampil di halaman publik.

### PPDB admin

1. Buka **Konten & PPDB → PPDB Admin** untuk melihat pendaftar beserta filter status/program/tahun ajaran.
2. Buka detail pendaftar, ubah status menjadi `verifying`, `needs_revision`, `verified`, `accepted`, atau `rejected`, dan isi catatan verifikasi.
3. Jika status sudah `verified`/`accepted`, tombol **Terima** dapat membuat data siswa baru. NIS wajib unik; akun login tidak dibuat otomatis — gunakan fitur generate akun di Data Siswa.
4. Dokumen pendaftar saat ini hanya bisa dibaca. Formulir publik belum mengunggah berkas.

## Notifikasi & portal orang tua

- **Dashboard → Notifikasi** menampilkan notifikasi pribadi; klik untuk menandai dibaca.
- **Administrasi → Kirim Notifikasi** mengirim ke satu pengguna atau seluruh peran aktif. Notifikasi hanya internal, bukan email/WhatsApp.
- **Administrasi → Data Master → Orang Tua** dan menu relasi orang tua–siswa dipakai untuk menautkan akun orang tua dengan siswa. Relasi langsung diverifikasi oleh admin.
- Orang tua membuka **Dashboard Orang Tua → Data Anak** untuk melihat ringkasan kehadiran, nilai, dan status tugas anak.

## Laporan

Kepala sekolah membuka **Dashboard Kepala Sekolah → Laporan & Grafik** untuk:

- ringkasan jumlah siswa/guru/kelas/mapel,
- persentase kehadiran 30 hari terakhir (`present` + `late`),
- jumlah PPDB per status,
- rata-rata nilai,
- aktivitas audit terbaru, dan siswa dengan kehadiran terendah,
- ekspor Excel/PDF untuk `students`, `teachers`, `attendance`, `grades`, dan `ppdb`.

PDF hanya berisi judul, tanggal, dan tabel data. Tidak ada tanda tangan atau analisis tambahan.

## Audit log

Halaman **Dashboard → Audit Log** (khusus Super Admin) mencatat login, logout, perubahan kata sandi, pembuatan akun, perubahan pengaturan, perubahan data master, jadwal, absensi, nilai, e-learning, CMS, PPDB, notifikasi, relasi orang tua, dan ekspor laporan.

## Hak akses

Tombol atau menu yang tidak sesuai peran disembunyikan, tetapi **perlindungan utama ada di server**. Jika pengguna mencoba mengakses API tanpa hak, responsnya adalah `401` (belum login) atau `403` (tidak memiliki hak akses).
