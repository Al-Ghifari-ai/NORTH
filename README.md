# NORTH — Personal AI Learning Platform (v0.6.2.3)

<p align="center">
  <img src="public/logo.png" alt="NORTH logo" width="120" height="120" style="border-radius:28px;box-shadow:0 16px 32px rgba(14,58,97,.3)">
  <h1 align="center">NORTH — Personal AI Learning Platform</h1>
  <p align="center"><b>v0.6.2.3</b> · Desktop app (Tauri 2 + React + Vite) untuk belajar satu-satu dengan tutor AI pribadi.<br>BYOK — bawa API key sendiri, tidak ada server NORTH, tidak ada AI bawaan.</p>
  <p align="center">
    <img alt="License" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
    <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11%20%7C%20macOS%20(Apple%20Silicon)-blue?style=flat-square">
    <img alt="Build Windows" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/windows.yml?label=Windows%20build&style=flat-square">
    <img alt="Build macOS" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/macos.yml?label=macOS%20build&style=flat-square">
    <img alt="Version" src="https://img.shields.io/badge/version-0.6.2.3-orange?style=flat-square">
  </p>
</p>

---

## 🎯 Apa Itu NORTH?

**NORTH** adalah aplikasi desktop **personal AI learning platform** yang menghubungkan Anda ke penyedia AI pilihan Anda (OpenAI, Claude, Gemini, DeepSeek, OpenRouter, Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM, Ollama, LM Studio, atau custom endpoint) — lalu berperan sebagai **tutor yang menyesuaikan gaya belajar, level, tujuan, dan ritme Anda**.

| Prinsip | Deskripsi |
|---------|-----------|
| **🔑 BYOK (Bring Your Own Key)** | Anda bawa API key sendiri. Tidak ada server NORTH, tidak ada AI bawaan, tidak ada batasan model. |
| **🔒 Data 100% Lokal** | Chat, profil, progres, roadmap, API key — semua hanya di perangkat ini (`localStorage`). |
| **💬 Satu Chat untuk Segalanya** | Tanya materi, minta kuis, riset Wikipedia, ikuti roadmap harian — semuanya di satu percakapan. |
| **🎨 Desain Sky & Glass** | Latar langit-awan 2720×1530 tajam, panel kaca (glassmorphism), animasi halus, tipografi Figtree + Bricolage Grotesque. |
| **📐 Renderer Edukatif Lengkap** | Markdown, tabel, blok kode (syntax highlight + tombol Salin), LaTeX/KaTeX (matematika & kimia), blockquote, daftar bertingkat. |

---

## 🖼 Tampilan Aplikasi

### Welcome Screen
<p align="center">
  <img src="docs/screenshots/welcome.jpg" alt="Welcome Screen" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Layar sambutan dengan animasi masuk halus, latar langit-awan tajam, tombol kaca "Mulai"</em>
</p>

### Penyedia AI (Provider Selection)
<p align="center">
  <img src="docs/screenshots/provider.jpg" alt="Provider Selection" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>13 penyedia AI dalam panel kaca kompak — input pill, tombol Lanjut & Lewati</em>
</p>

### Onboarding (11 Langkah)
<p align="center">
  <img src="docs/screenshots/onboarding.jpg" alt="Onboarding" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Pemilihan topik belajar + topik kustom, estimasi waktu, level, tujuan</em>
</p>

### Chat & Tutor AI
<p align="center">
  <img src="docs/screenshots/chat-wide.jpg" alt="Chat Wide Sidebar" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Sidebar lebar — riwayat percakapan penuh, profil, pengaturan</em>
</p>

<p align="center">
  <img src="docs/screenshots/chat-narrow.jpg" alt="Chat Narrow Sidebar" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Sidebar sempit (|< / ->|) — fokus ke konten chat, anti-overflow, streaming real-time, time-to-first-token</em>
</p>

### Kuis Interaktif (Slide-based)
<p align="center">
  <img src="docs/screenshots/quiz.jpg" alt="Interactive Quiz" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Satu soal per slide, opsi terkunci setelah jawab, feedback benar/salah + pembahasan, progres segmen</em>
</p>

### Progres Belajar (Grafik Gunung SVG)
<p align="center">
  <img src="docs/screenshots/progress.jpg" alt="Learning Progress" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Vektor SVG tajam, garis Base Camp → Puncak mulus, label "Kamu di sini" selalu terbaca, statistik harian</em>
</p>

### Profil Belajar
<p align="center">
  <img src="docs/screenshots/profile.jpg" alt="Learning Profile" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Ringkasan topik, durasi, streak, akurasi kuis, roadmap aktif</em>
</p>

### Pengaturan (2 Kolom Lengkap)
<p align="center">
  <img src="docs/screenshots/settings.jpg" alt="Settings" width="700" style="border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.15)">
  <br><em>Umum, Penyedia AI, Tampilan, Data Lokal (backup/restore JSON), Pintasan, Tentang NORTH</em>
</p>

> Semua screenshot ada di [`docs/screenshots/`](docs/screenshots/) — tambahkan gambar Anda sendiri ke folder tersebut.

---

## ✨ Fitur Utama v0.6.2.3

### 🎨 Latar 2720×1530 Tajam Tanpa Pecah
Menggunakan **latar asli resolusi penuh** (`public/bg-welcome.jpg`, `public/bg-setup.jpg`, `public/bg-app.jpg`) tanpa efek `transform: scale` yang membuat buram. Gambar tetap tajam di layar 4K maupun laptop standar.

### 🤖 13 Penyedia AI Siap Pakai
| Penyedia | Template ID | Base URL | Catatan |
|----------|-------------|----------|---------|
| OpenAI / **Codex** | `openai` / `codex` | `https://api.openai.com/v1` | Codex = API OpenAI; butuh key `platform.openai.com` |
| Anthropic (Claude) | `anthropic` | `https://api.anthropic.com/v1` | Header `anthropic-version: 2023-06-01`; streaming ✅ |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` | Key di URL query; streaming `alt=sse` ✅ |
| DeepSeek | `deepseek` | `https://api.deepseek.com/v1` | OpenAI-compatible ✅ |
| OpenRouter | `openrouter` | `https://openrouter.ai/api/v1` | Ribuan model ✅ |
| Mistral | `mistral` | `https://api.mistral.ai/v1` | ✅ |
| NVIDIA NIM | `nvidia` | `https://integrate.api.nvidia.com/v1` | ✅ |
| Moonshot / Kimi | `kimi` | `https://api.moonshot.ai/v1` | ✅ |
| Zhipu / GLM | `glm` | `https://open.bigmodel.cn/api/paas/v4` | ✅ |
| **Ollama (Lokal)** | `ollama` | `http://localhost:11434/v1` | Aktifkan `OLLAMA_ORIGINS=*` untuk streaming |
| **LM Studio (Lokal)** | `lmstudio` | `http://localhost:1234/v1` | Server lokal harus jalan |
| **Custom** | `custom` | *bebas* | Base URL + API key + model + header kustom (JSON) |

> Provider bawaan hanya menampilkan field API key; model diambil otomatis dari `/models` saat klik **Lanjut**. Hanya **Custom** (dan Ollama/LM Studio untuk base URL) yang menampilkan pilihan model manual.

### 📝 Renderer Markdown & Matematika Lengkap
- **Markdown**: H1–H4, **tebal**, *miring*, ~~coret~~, daftar bertingkat, blockquote, pemisah, tautan, tabel (scroll horizontal), blok kode **label bahasa + syntax highlighting + tombol Salin**
- **LaTeX/KaTeX**: `$...$`, `$$...$$`, `\(...\)`, `\[...\]` — pecahan, pangkat, subskrip, akar, sigma, integral, persamaan kimia (`\ce{H2O}`)
- **Aman saat streaming**: Markdown/LaTeX/tabel yang belum selesai tidak merusak tampilan; HTML mentah dari model dimatikan

### 🧠 Alur Belajar Terstruktur + Roadmap Harian
1. **Topik baru** → tutor menanyakan: tujuan, level, waktu harian, durasi (minggu)
2. **Roadmap JSON** (` ```roadmap `) divalidasi & disimpan ke `localStorage` (`north.roadmaps.v2`)
3. **Panel rencana**: progres, hari aktif, tombol **Mulai Hari N**, **Ubah rencana**
4. **Kontinuitas**: roadmap, hari selesai, kesalahan berulang, hasil kuis masuk ke system prompt setiap chat

### 🎯 Pilihan Akhir Pelajaran
Setelah menjelaskan, tutor **berhenti** dan menampilkan tombol:
- **Perdalam topik** · **Contoh lain** · **Uji pemahaman** · **Ringkas** · **Lanjut hari berikutnya** (jika ada roadmap)

### 🃏 Kuis Interaktif Slide-based (Terkunci & Grounded)
1. Klik **Buat Kuis** / **Uji pemahaman** → NORTH kumpulkan materi (±5.600 char) sebagai **satu-satunya sumber kebenaran**
2. Model generate JSON → divalidasi: 4 opsi unik, 1 jawaban benar, penjelasan wajib, posisi diacak
3. **`groundQuiz()`** buang soal tanpa dukungan token dari materi; kalau semua buang → kuis ditolak dengan pesan jelas
4. **Slide per soal**: pilih A/B/C/D sekali → **terkunci** (`disabled`), feedback benar/salah + pembahasan → **Pertanyaan berikutnya**
5. **Lihat hasil**: skor + analisis tiap soal (jawaban Anda, jawaban benar, pembahasan)
6. **Tutup** → kartu mengecil: "Kuis selesai · jawaban sudah terkunci"
7. Status `progress`/`done`/`scored` tersimpan → **tidak bisa dijawab ulang** walau aplikasi dibuka ulang

### ⚡ Streaming + Performa
- SSE via fetch untuk OpenAI-compatible, Anthropic, Gemini (fallback otomatis ke proxy Tauri bila CORS tolak)
- Konteks dipangkas: 10 pesan terakhir, maks 7.000 char/pesan, total ±24.000 char
- **Time-to-first-token** & **total duration** ditampilkan di bawah jawaban

### 🛡 Keamanan & Privasi
- **Tidak ada telemetri**, tidak ada analytics, tidak ada panggilan ke server NORTH
- API key disimpan lokal (localStorage) — backup/restore JSON di menu **Data Lokal**
- Proxy HTTP Tauri (`src-tauri/src/main.rs`) via `reqwest` — bypass CORS tanpa expose key ke frontend

---

## 📥 Unduh & Install

### 📦 Release v0.6.2.3 (Terbaru)

| Platform | File | Ukuran | SHA256 |
|----------|------|--------|--------|
| **Windows 10/11 (x64)** | [`NORTH-0.6.2.3-windows-x64.exe`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.2.3/NORTH-0.6.2.3-windows-x64.exe) | ~85 MB | `pending` |
| **macOS 13+ (Apple Silicon M-Series)** | [`NORTH-0.6.2.3-macos-apple-silicon.dmg`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.2.3/NORTH-0.6.2.3-macos-apple-silicon.dmg) | ~92 MB | `pending` |

> **Catatan**: Link di atas akan aktif setelah GitHub Actions build selesai dan Release dibuat. Jika link 404, unduh dari **Actions Artifacts** (lihat bagian bawah).

### 🔄 Cara Install

#### Windows
1. Unduh `NORTH-0.6.2.3-windows-x64.exe`
2. Jalankan installer (NSIS) → ikuti wizard
3. Buka **NORTH** dari Start Menu / Desktop

#### macOS (Apple Silicon M1/M2/M3)
1. Unduh `NORTH-0.6.2.3-macos-apple-silicon.dmg`
2. Buka DMG → seret **NORTH.app** ke folder **Applications**
3. Buka dari Launchpad / Applications
4. Jika muncul "cannot be opened because the developer cannot be verified":  
   `System Settings → Privacy & Security → Open Anyway` atau jalankan:  
   ```bash
   xattr -d com.apple.quarantine /Applications/NORTH.app
   ```

---

## 🛠 Build Sendiri (Development)

### Prasyarat Umum
- **Node.js LTS** (v20+)
- **Rust** (`rustup` stable)
- **Git**

### Windows (x64)
```bash
# Prasyarat tambahan: MSVC C++ Build Tools + WebView2 Runtime
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH
npm install
npm run tauri dev        # development (hot reload)
npm run tauri build      # production build → NSIS installer
# Output: src-tauri/target/release/bundle/nsis/NORTH-0.6.2.3-windows-x64.exe
```

### macOS (Apple Silicon aarch64)
```bash
# Prasyarat tambahan: Xcode Command Line Tools (xcode-select --install)
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH
npm install
npm run tauri dev                           # development
npm run tauri build -- --target aarch64-apple-darwin  # production → DMG + .app
# Output: src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/NORTH-0.6.2.3-macos-apple-silicon.dmg
```

> Installer **tidak di-commit** ke repo. Selalu build dari source atau unduh dari **GitHub Actions Artifacts / Releases**.

---

## 📁 Struktur Proyek

```
NORTH/
├── public/
│   ├── logo.png                 # Logo pegunungan (120×120)
│   ├── bg-welcome.jpg           # Latar Welcome 2720×1530
│   ├── bg-setup.jpg             # Latar Setup/Provider 2720×1530
│   └── bg-app.jpg               # Latar Chat/App 2720×1530
├── docs/screenshots/            # Screenshot UI untuk README
├── src/
│   ├── App.jsx                  # UI utama: Welcome, Provider, Onboarding, Chat, Quiz, Progress, Profile, Settings, Data
│   ├── MountainProgress.jsx     # Grafik gunung SVG vektor (Base Camp → Puncak)
│   ├── QuizCard.jsx             # Kuis slide (satu soal, terkunci, feedback, hasil)
│   ├── markdown.jsx             # Renderer Markdown + KaTeX + highlight.js + Salin
│   ├── prompts.js               # System prompt tutor, onboarding, parser roadmap, grounding kuis
│   ├── providers.js             # Registry 13 provider, adapter chat/stream, parser respons, Wikipedia search
│   ├── storage.js               # localStorage (north.*.v2), migrasi, backup/restore JSON
│   ├── styles.css               # Desain Sky & Glass, animasi, glassmorphism, responsive
│   └── main.jsx                 # Entry point React
├── src-tauri/
│   ├── src/main.rs              # HTTP proxy backend (reqwest) — bypass CORS
│   ├── build.rs                 # Build script (versi, icon, dsb)
│   ├── tauri.conf.json          # productName "NORTH", version 0.6.2.3, CSP, bundle NSIS + DMG
│   ├── Cargo.toml / Cargo.lock
│   ├── capabilities/default.json
│   └── icons/
│       ├── icon.icns            # macOS Apple Silicon (1024×1024)
│       ├── icon.ico             # Windows (256×256)
│       └── 128x128.png / @2x.png / 32x32.png
├── .github/workflows/
│   ├── windows.yml              # Windows x64 build (NSIS)
│   └── macos.yml                # macOS Apple Silicon build (DMG)
├── package.json                 # version 0.6.3 (build), 0.6.2.3 (release)
├── vite.config.js
├── index.html
├── .gitignore
└── README.md
```

---

## ⚙️ Teknologi

| Lapisan | Teknologi | Versi |
|---------|-----------|-------|
| **UI Framework** | React | 18 |
| **Build Tool** | Vite | 5 |
| **Desktop Runtime** | Tauri | 2 |
| **Backend (Rust)** | reqwest, serde, tauri | latest |
| **Markdown Parser** | markdown-it | 15 |
| **Math Rendering** | KaTeX | 0.19 |
| **Syntax Highlight** | highlight.js | 11 |
| **Icons** | lucide-react | latest |
| **Fonts** | Figtree + Bricolage Grotesque | `@fontsource` (lokal) |
| **Storage** | localStorage (`north.*.v2`) | — |
| **CI/CD** | GitHub Actions | `windows-latest` + `macos-latest` |

> **Bundle offline**: Semua aset (font, KaTeX, latar langit) sudah di-bundle. Aplikasi jalan offline kecuali panggilan ke provider AI.

---

## 🔧 Konfigurasi Lanjutan

### Variabel Lingkungan (Opsional)
| Variabel | Fungsi |
|----------|--------|
| `OLLAMA_ORIGINS=*` | Aktifkan streaming langsung dari Ollama lokal |
| `TAURI_SIGNING_IDENTITY=-` | Skip code signing macOS (CI) |
| `TAURI_SKIP_SIGNING=true` | Skip signing Tauri bundle |

### Pintasan Keyboard
| Shortcut | Aksi |
|----------|------|
| `Ctrl/Cmd + Enter` | Kirim pesan |
| `Ctrl/Cmd + Shift + Enter` | New line di composer |
| `Ctrl/Cmd + B` | Toggle sidebar |
| `Ctrl/Cmd + ,` | Buka Pengaturan |
| `Escape` | Tutup modal / keluar fullscreen |

---

## ⚠️ Keterbatasan Jujur

- **SQLite belum** — masih `localStorage`; roadmap sudah punya key sendiri (`north.roadmaps.v2`), ekspor JSON = jalur migrasi data
- **Streaming fetch langsung** — bila provider tolak CORS, fallback ke proxy Tauri non-streaming. Matikan **Streaming jawaban** di Pengaturan jika lambat/bermasalah
- **Kuis di luar materi** — grounding pakai heuristik token; materi pendek/beda bahasa → soal bisa terbung. Model patuh instruksi = hasil terbaik
- **Riset web hanya Wikipedia** (ID+EN, tanpa key) — bukan pencarian umum
- **Gambar/diagram web belum** — prompt melarang mengarang URL gambar
- **Langganan ≠ API key** — ChatGPT Plus, Claude Pro, GitHub Copilot, dll **bukan** API key
- **Installer harus dibangun di Windows/macOS/CI** — tidak ada binary di repo
- **macOS Gatekeeper** — build CI tidak di-sign (`TAURI_SKIP_SIGNING=true`), user perlu `xattr -d com.apple.quarantine` atau "Open Anyway"

---

## 📄 Lisensi

**MIT License** — lihat [`LICENSE`](LICENSE) (jika ada) atau gunakan bebas untuk keperluan pribadi/komersial dengan mempertahankan copyright notice.

---

## 🙌 Kontribusi & Feedback

| Cara | Link |
|------|------|
| **Lapor Bug** | [GitHub Issues → Bug Report](https://github.com/Al-Ghifari-ai/NORTH/issues/new?template=bug_report.md) |
| **Minta Fitur** | [GitHub Issues → Feature Request](https://github.com/Al-Ghifari-ai/NORTH/issues/new?template=feature_request.md) |
| **Diskusi** | [GitHub Discussions](https://github.com/Al-Ghifari-ai/NORTH/discussions) |
| **Pull Request** | Fork → branch → PR ke `main` |

> PR yang memperbaiki bug, menambah provider, memperbaiki UI/UX, atau dokumentasi — sangat welcome.

---

## 📦 Releases

### v0.6.2.3 (Latest) — 2026-12-17
- **Latar 2720×1530 tajam** tanpa scale/blur (`bg-welcome.jpg`, `bg-setup.jpg`, `bg-app.jpg`)
- **Grafik gunung SVG vektor** (`MountainProgress.jsx`) — tajam di semua resolusi
- **Kuis slide** (`QuizCard.jsx`) — terkunci, grounded, feedback lengkap
- **macOS Apple Silicon support** — workflow `macos.yml`, `icon.icns`, target `aarch64-apple-darwin`
- **13 provider AI** — OpenAI, Codex, Anthropic, Gemini, DeepSeek, OpenRouter, Mistral, NVIDIA, Kimi, GLM, Ollama, LM Studio, Custom
- **Renderer Markdown + KaTeX + highlight.js** lengkap dengan tombol Salin
- **Roadmap harian terstruktur** + kontinuitas konteks
- **Pengaturan 2 kolom** — Data Lokal (backup/restore JSON include API key)

**Download:**
- Windows: [`NORTH-0.6.2.3-windows-x64.exe`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.2.3/NORTH-0.6.2.3-windows-x64.exe)
- macOS: [`NORTH-0.6.2.3-macos-apple-silicon.dmg`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.2.3/NORTH-0.6.2.3-macos-apple-silicon.dmg)

---

### v0.6.2.2 — 2026-12-16
- Perbaikan JSX `apiKey` (build error)
- Kuis grounding & slide locking
- Streaming fallback Tauri proxy

### v0.6.0 — 2026-12-15
- Rilis pertama **Sky & Glass** UI
- Markdown + KaTeX renderer
- Roadmap harian + onboarding 11 langkah

---

## 🏷 Artifact Names (GitHub Actions)

Jika Release belum dibuat, unduh dari **Actions → Run → Artifacts**:

| Workflow | Artifact Name | File |
|----------|---------------|------|
| Windows installer (x64) | `NORTH-0.6.2.3-windows-x64` | `.exe` (NSIS) |
| macOS installer (Apple Silicon M-Series) | `NORTH-0.6.2.3-macos-apple-silicon` | `.dmg` |

---

<p align="center">
  <b>NORTH v0.6.2.3</b> — Dibangun dengan Tauri 2 + React 18 + Vite 5 + Rust.<br>
  Logo pegunungan & desain oleh pemilik. AI tutor oleh <i>system prompt</i> profesional.<br>
  <br>
  <a href="https://github.com/Al-Ghifari-ai/NORTH/issues">Lapor Bug</a> · 
  <a href="https://github.com/Al-Ghifari-ai/NORTH/discussions">Diskusi</a> · 
  <a href="https://github.com/Al-Ghifari-ai/NORTH/releases">Releases</a>
</p>