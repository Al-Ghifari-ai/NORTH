# NORTH v0.6.7

Pembaruan pembacaan lampiran dokumen, perbaikan UI Pengaturan & dropdown model, kecepatan update Windows, dan kustomisasi desktop (tetap mempertahankan animasi v0.6.6.1):

- **Baca Isi File PDF, DOCX, PPTX & XLSX di Chat**: Lampiran dokumen diekstrak langsung di perangkat secara lokal (termasuk fallback render halaman gambar untuk PDF hasil scan) sehingga AI benar-benar bisa membaca dan menganalisis isi modulmu.
- **Tempel Gambar (`Ctrl+V` / `⌘V`) di Chat**: Paste screenshot atau gambar dari clipboard langsung ke kolom chat tanpa error.
- **Dropdown Pilih Model Anti-Terpotong & Scroll Penuh**: Menu pilih model di Penyedia AI (Antigravity, Codex, dll.) kini dirender sebagai portal mengambang dengan deteksi arah otomatis (buka ke atas bila ruang bawah sempit) dan scrollbar yang bisa digulir lancar.
- **Badge & Pill Liquid Glass Serasi**: Memperbaiki kotak putih kaku di atas header *Penyedia AI & Penggunaan* (`ph-active-chip`) dan badge sejenis agar menjadi kapsul Liquid Glass transparan yang menyatu dengan latar belakang di Light & Dark Mode.
- **Update Windows Lebih Cepat + Progress Live**: Kompresi installer NSIS diubah ke `zlib` agar ekstraksi jauh lebih cepat, dilengkapi progress bar 0–100%, deteksi pembaruan otomatis saat aplikasi dibuka, dan versi dinamis di Tentang NORTH.
- **Scroll Penuh di Pengaturan → Penyedia AI**: Memperbaiki batas tinggi modal agar seluruh daftar penyedia bisa di-scroll sampai paling bawah lengkap dengan scrollbar yang terlihat.
- **Foto Profil & Wallpaper Aman di IndexedDB + 4K Liquid Glass Adaptif**: Gambar besar dipindahkan ke IndexedDB agar foto profil tidak hilang setelah update, wallpaper 4K tetap tajam, dan warna Liquid Glass menyesuaikan palet warna wallpaper secara otomatis.
