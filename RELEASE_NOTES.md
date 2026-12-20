# NORTH v0.6.7.3

Perbaikan bug & pembenahan tampilan dari v0.6.7.2 (semua fitur dan animasi tetap).

## 🐞 Perbaikan

- **Tombol "Usage" / dropdown model tidak lagi crash** (`ReferenceError: createPortal is not defined`): `createPortal` kini diimpor dengan benar di Penyedia AI.
- **Panel Pengaturan tidak lagi menumpuk**: footer Pengaturan (Simpan + info data lokal) kini sticky dengan latar kaca blur — isi drawer penyedia bisa di-scroll tanpa tumpang-tindih.
- **AI kini membaca lampiran dokumen dengan benar**: konten PDF/DOCX/PPTX/XLSX yang diekstrak kini disertakan dengan instruksi tegas agar dibaca (batas dinaikkan menjadi 70 halaman / 40.000 karakter), plus aturan di system prompt agar AI tidak pernah mengaku "tidak bisa mengakses file".
- **Wallpaper kini dijamin diterapkan dengan resolusi ASLI**: gambar 4K/8K tidak pernah di-downscale atau re-encode — yang tersimpan dan ditampilkan persis file aslinya. Kegagalan baca gambar kini diberi tahu lewat toast, bukan diam-diam gagal.

## ✨ Baru

- **Kirim ulang & hapus pesan milik sendiri**: arahkan kursor ke bubble pesan Anda di chat — muncul tombol ⟳ (kirim ulang, jawaban lama dibuang dan AI menjawab ulang) dan 🗑 (hapus pesan beserta balasannya).

## 🎨 Tampilan

- **Profil Belajar & Akun Saya** didesain ulang: kartu kaca berlapis dengan aksen gradien halus, spesifikasi belajar berubah dari garis kaku menjadi kartu mini yang hidup, dan avatar dengan bayangan lebih dalam.
- **Progres Belajar**: pemilih topik Base Camp kini pill liquid glass dengan chevron kustom, kartu statistik bergradasi, dan daftar topik jadi kartu lembut yang terangkat saat disentuh.

## 📦 Downloads

| Platform | File | Type |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `NORTH-0.6.7.3-windows-x64.exe` | NSIS installer |
| **macOS 13+ (Apple Silicon M-Series)** | `NORTH-0.6.7.3-macos-apple-silicon.dmg` | DMG installer |

> Download directly from the **Assets** section below.
