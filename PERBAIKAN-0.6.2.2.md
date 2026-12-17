# NORTH 0.6.2.2 — Pembaruan & Panduan Build

## Ringkasan Perbaikan
1. **Tampilan 1:1 tajam (anti-buram):** Menghapus `transform: scale(var(--z))` dan gambar tempelan buram; mengganti seluruh latar dengan aset 2560×1440 (`sky-welcome.jpg`, `welcome-clouds.png`, `sky-app.jpg`).
2. **Welcome Screen beranimasi:** Huruf **NORTH** muncul bertahap dari balik lapisan awan cumulus transparan (`welcome-clouds.png`), dilengkapi tombol kaca **Mulai** yang interaktif.
3. **Anti-overflow & Filter Reasoning Chat:** Memblokir part `thought: true` / blok `<think>` dari model reasoning (seperti Gemma 4) agar tidak bocor ke chat, dan menonaktifkan 4-space indented code block di `markdown-it` serta memasang guard overflow di `.aiCard`.
4. **Gaya bahasa tutor natural (anti AI-slop):** Pembaruan system prompt di `src/prompts.js` agar tutor langsung mengajar dengan lugas, analogi konkret, dan callout **Langkah berikut:**.
5. **Grafik Gunung Progres SVG Vektor:** Mengganti `mountain.jpg` buram dengan ilustrasi gunung Alpine SVG tajam, jalur melengkung mengikuti lereng, milestone *Konsep Fundamental*, dan pil `Kamu di sini · X%` yang bebas tumpang tindih bahkan di 0%.
6. **Dukungan macOS Apple Silicon (M-Series):** Menambahkan `src-tauri/icons/icon.icns`, `minimumSystemVersion: "11.0"`, kompatibilitas `-webkit-backdrop-filter` + scroll flex WebKit, serta `.github/workflows/macos.yml` (`macos-14`, target `aarch64-apple-darwin`).

## Cara Upload & Build di GitHub
1. Timpa seluruh isi repositori `NORTH` dengan file di folder ini (hapus `public/bg-welcome.jpg`, `public/bg-app.jpg`, `public/bg-setup.jpg`, `public/mountain.jpg` bila masih ada di repo lama).
2. Commit dan push ke branch `main`.
3. Buka tab **Actions** di GitHub:
   - **Build Windows (x64)** → unduh artifact `NORTH-0.6.2.2-windows-x64` (`.exe`).
   - **Build macOS (Apple Silicon M-Series)** → unduh artifact `NORTH-0.6.2.2-macos-apple-silicon` (`.dmg` & `.app.zip`).

## Catatan Pertama Kali Membuka di macOS (Unsigned Build)
Jika macOS Gatekeeper menampilkan peringatan *"NORTH rusak dan tidak dapat dibuka"* karena belum ditandatangani Apple Developer Certificate berbayar, pindahkan `NORTH.app` ke folder **Applications** lalu jalankan sekali di Terminal:

```bash
xattr -cr /Applications/NORTH.app
```
