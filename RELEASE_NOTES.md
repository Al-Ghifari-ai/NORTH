# NORTH v0.7.5

- **Agentic Learning System (Web Search, Deep Search & Auto-Create Skills)**: Aktifkan Web Search live atau Deep Search multi-sumber dengan sitasi otomatis langsung dari bilah chat, plus kelola & buat NORTH Agent Skills secara otomatis lewat chat (`buat skill ...`) atau menu **Skills** di sidebar.
- **Gunung Progres 3 Suasana Waktu (Pagi Sunrise, Siang, Malam Berbintang)**: Ilustrasi gunung asli NORTH kini berubah suasana otomatis mengikuti waktu lokal (dengan bentuk gunung 100% identik, dan bisa diklik untuk pratinjau Pagi/Siang/Malam).
- **Timer Fokus Liquid Glass & Bel Selesai Jernih**: Desain ulang penuh menggunakan Liquid Glass portal (tidak terpotong di atas), suara latar aneh dihapus total, dan diganti bel selesai 2-nada lembut yang bisa dites langsung.
- **Ekstraksi PDF Native di Rust**: Dokumen PDF/modul belajar kini diekstrak langsung di backend Rust (`pdf-extract`) sebagai lapisan utama sebelum fallback ke `pdfjs-dist` & render gambar untuk PDF scan.
- **Notifikasi Update Instan saat Buka Aplikasi**: Pengecekan `latest.json` kini berjalan native lewat Rust `reqwest` (bebas CORS WebView2, ~300ms) paralel dengan Tauri Updater.
- **Perbaikan UI Liquid Glass & Keterbacaan**: Menu lampiran (`Gambar / File / Folder`) kini memakai Liquid Glass bening, teks kartu AI di Dark Mode jauh lebih tajam di wallpaper warna-warni, bubble chat user netral & tingginya rapi, serta sidebar dibersihkan dari chip terpotong dan dialog `tauri.localhost says`.
- **Profil Belajar Digabung ke Akun Saya**: Tombol Profil terpisah di sidebar dihapus; seluruh info Profil Belajar (topik fokus, level, target harian, gaya penjelasan, dan tombol ubah) kini menyatu rapi di halaman **Akun Saya**.
