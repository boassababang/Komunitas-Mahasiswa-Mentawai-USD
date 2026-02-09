# Komunitas USD - Website Dinamis

Website komunitas Universitas Sanata Dharma yang lengkap dengan berita, kegiatan, dokumen, data mahasiswa, struktur organisasi, kalender akademik, dan profil admin.

## Fitur Utama

### 👥 Publik (Semua orang)
- **Berita & Kegiatan**: Artikel lengkap dengan konten rich text, gambar, video, dan dokumen
- **Kalender Akademik**: Sinkronisasi otomatis dengan jadwal akademik USD
- **Data Mahasiswa**: Filter per angkatan (2024, 2025, 2026, 2027, 2028, 2030)
- **Struktur Kepengurusan**: Daftar posisi dan nama pengurus
- **Footer**: Informasi kontak, lokasi, dan media sosial

### 🔐 Admin-Only (Hanya akses admin)
- **Editor Berita Lengkap**: 
  - Rich text editor (Quill.js) untuk format teks (bold, italic, list, heading, link)
  - Upload gambar pendukung (JPG, PNG, SVG - max 300MB)
  - Upload video (max 100MB)
  - Upload dokumen (PDF, DOC, DOCX - max 100MB)
  - Metadata otomatis: nama penulis, NIM, angkatan, tanggal publikasi
  - Edit dan hapus berita
- **Manajemen Dokumen**: Upload, download, dan hapus dokumen
- **Profil Admin**: Edit informasi pribadi, lokasi komunitas, kontak WhatsApp, media sosial
- **Sinkron Kalender**: Tarik event dari `academicCalendar.json`

#### Edit/Hapus Berita
Tombol Edit dan Hapus **hanya muncul di admin panel**, bukan di tampilan publik berita.

## Cara Menjalankan

### 1. Persiapan
Pastikan Anda memiliki salah satu dari:
- PHP (`php -S localhost:8000`)
- Node.js dengan Serve (`npx serve`)
- Python 3 (`python -m http.server 8000`)

### 2. Jalankan Server

**Opsi A - PHP (Recommended)**:
```powershell
cd "d:/Boas Sababang/web/dynamic-site"
php -S localhost:8000
```

**Opsi B - Node.js + Serve**:
```powershell
cd "d:/Boas Sababang/web/dynamic-site"
npm install -g serve
serve
```

**Opsi C - Python 3**:
```powershell
cd "d:/Boas Sababang/web/dynamic-site"
python -m http.server 8000
```

### 3. Akses Website
Buka browser dan pergi ke: **http://localhost:8000**

## Backend (opsional)
Untuk autentikasi dan penyimpanan file server-side, saya menyiapkan scaffold Node.js + Express di folder `server`.

1. Install dependencies:
```powershell
cd "d:/Boas Sababang/web/dynamic-site/server"
npm install
```
2. Jalankan server:
```powershell
set ADMIN_PASSWORD=yourpassword
node server.js
```
Server default berjalan di `http://localhost:3000` dan menyediakan endpoint demo:
- `POST /api/login` (body {password})
- `GET /api/news`, `POST /api/news` (multipart upload fields: image, video, document)
- `GET /api/docs`, `POST /api/docs` (upload file)

Frontend dapat dikonfigurasi nanti untuk beralih ke backend dengan menambahkan logika client-side.

## Login Admin

1. Klik tombol "Masuk Admin" di pojok kanan atas
2. Masukkan password: **admin123**
3. Setelah berhasil, panel admin untuk edit berita akan muncul

#### Mengubah Password
Edit file `app.js` baris yang berisi `localStorage.setItem('usd_admin_password', btoa('admin123'))` dan ganti 'admin123' dengan password baru.

## Format & Batasan File

### Gambar Pendukung
- Format: JPG, PNG, SVG
- Ukuran max: 300 MB
- Gunakan untuk thumbnail atau ilustrasi berita

### Video Pendukung
- Format: MP4, WebM, Ogg (semua video format)
- Ukuran max: 100 MB
- Video akan embed langsung di berita

### Dokumen Pendukung
- Format: PDF, DOC, DOCX
- Ukuran max: 100 MB
- User bisa langsung download dari berita

## Struktur Data

### News (Berita)
```json
{
  "id": 1234567890,
  "title": "Judul Berita",
  "content": "<p>Konten HTML dari Quill editor</p>",
  "author": "Nama Penulis",
  "nim": "2024001",
  "year": 2024,
  "date": "2026-02-09",
  "image": "data:image/png;base64,...",
  "video": "data:video/mp4;base64,...",
  "document": "data:application/pdf;base64,..."
}
```

### Profile (Profil Admin)
```json
{
  "name": "Nama Admin",
  "phone": "6287234567890",
  "location": "Jl. Karangasem, Yogyakarta",
  "social": "https://instagram.com/..."
}
```

### Academic Calendar
File `academicCalendar.json`:
```json
[
  {
    "title": "Awal Semester",
    "date": "2026-08-01",
    "desc": "Perkuliahan dimulai"
  }
]
```

## Penyimpanan Data

Metadata (berita, daftar dokumen, mahasiswa, profil) disimpan di **localStorage**.
File media besar (gambar, video, dokumen) disimpan di **IndexedDB** agar tidak memenuhi localStorage dan lebih andal untuk file besar.
- Data persisten hingga pengguna menghapus browser/IndexedDB
- Untuk deployment production sebaiknya gunakan backend storage dan database

## Tips & Trik

1. **Menjaga Data**: Export data berkala via browser DevTools (F12 → Application → LocalStorage)
2. **Backup**: Simpan export data sebagai JSON file
3. **Custom Password**: Edit `app.js` untuk ganti password admin
4. **Responsive**: Website sudah mobile-friendly
5. **SEO**: Tambahkan meta tags di `index.html` untuk SEO

## Technology Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Rich Text Editor**: Quill.js
- **Storage**: Browser LocalStorage
- **Icons**: Unicode emoji

## Future Enhancement

- Backend database (Firebase, MongoDB, PostgreSQL)
- User authentication (login untuk mahasiswa)
- Export berita ke PDF
- Notifikasi push
- Integrasi Google Calendar
- WhatsApp Bot untuk notifikasi agenda
- Progressive Web App (PWA)

---

**Version**: 2.0 (Editor & Media Support)  
**Last Updated**: Feb 9, 2026