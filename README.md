# NORTH — v0.6.2.3

Aplikasi desktop tutor belajar pribadi berbasis Tauri 2 + React untuk **Windows (x64)** dan **macOS Apple Silicon (M-Series)**.

## Pembaruan v0.6.2.3
- **Latar 2720×1530 tajam tanpa pecah**: Menggunakan latar asli tanpa efek `transform: scale` yang membuat buram (`public/bg-welcome.jpg`, `public/bg-setup.jpg`, `public/bg-app.jpg`).
- **UI/UX identik dengan desain referensi**:
  - Layar Welcome dengan animasi masuk halus dan tombol kaca interaktif **Mulai**.
  - Layar **Penyedia AI** bergaya kaca buram kompak dengan 13 penyedia, input pill, tombol **Lanjut**, dan **Lewati**.
  - Layar **Onboarding** 11 langkah dengan pemilihan topik dan topik kustom.
  - Halaman **Chat** dengan sidebar lebar & sempit (`|<` / `->|`), anti-overflow kartu balasan, pembersih blok `<think>`/`reasoning_content`, serta prompt tutor berbahasa Indonesia yang lugas dan natural.
  - Halaman **Kuis Interaktif** dengan progres segmen, feedback benar/salah, dan penjelasan.
  - Halaman **Progres Belajar** dengan grafik gunung vektor SVG tajam, garis Base Camp ke Puncak yang mulus, dan label `Kamu di sini` yang selalu terbaca jelas.
  - Halaman **Pengaturan** 2 kolom lengkap (Umum, Penyedia AI, Tampilan, Data Lokal, Pintasan, Tentang NORTH).
- **Dukungan macOS Apple Silicon (M-Series)**: Workflow `.github/workflows/macos.yml` (`macos-14`, target `aarch64-apple-darwin`) dan ikon Apple `.icns`.

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```

Untuk build desktop Tauri:
```bash
npm run tauri build
```
