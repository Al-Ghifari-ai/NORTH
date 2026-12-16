# NORTH — Personal AI Learning Platform (v0.5.1)

<p align="center">
  <img src="public/logo.png" alt="NORTH logo" width="120" height="120" style="border-radius:24px;box-shadow:0 12px 24px rgba(14,58,97,.25)">
  <h1 align="center">NORTH — Personal AI Learning Platform</h1>
  <p align="center"><b>v0.5.1</b> · Desktop app (Tauri + React + Vite) untuk belajar satu-satu dengan tutor AI pribadi.<br>BYOK — bawa API key sendiri, tidak ada server NORTH, tidak ada AI bawaan.</p>
  <p align="center">
    <img alt="GitHub release" src="https://img.shields.io/github/v/release/Al-Ghifari-ai/NORTH?label=release&style=flat-square">
    <img alt="License" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
    <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11-blue?style=flat-square">
    <img alt="Build" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/windows-installer.yml?label=build&style=flat-square">
  </p>
</p>

---

## 🎯 Apa itu NORTH?

NORTH adalah **desktop app belajar pribadi** yang menghubungkanmu ke penyedia AI pilihanmu (OpenAI, Claude, Gemini, DeepSeek, OpenRouter, Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM, Ollama, LM Studio, atau custom endpoint) — lalu berperan sebagai **tutor yang menyesuaikan gaya belajar, level, tujuan, dan ritme kamu**.

- **Tidak ada AI bawaan** — kamu bawa API key sendiri (BYOK)
- **Data 100% lokal** — chat, profil, progres, API key hanya di perangkat ini
- **Satu chat untuk segalanya** — tanya materi, minta kuis, riset web, semuanya di satu percakapan

---

## ✨ Fitur Utama (v0.5.1)

| Fitur | Deskripsi |
|-------|-----------|
| **🏔 Ikon & Branding** | Logo pegunungan asli pemilik → diterapkan ke ikon aplikasi (`.ico`, PNG 32/128/256), welcome screen, sidebar |
| **🔌 Provider BYOK Sederhana** | Pilih penyedia → tempel API key → klik **Hubungkan**. Model diambil **otomatis** dari `/models`. Provider bawaan **tidak menampilkan base URL / pilihan model**. Hanya **Custom** yang bebas base URL + model + header kustom. |
| **📚 Codex Template** | Template khusus **Codex (OpenAI API)** dengan catatan: Codex memakai endpoint API OpenAI yang sama — login ChatGPT Plus/Pro saja **tidak** bisa dipakai, tetap butuh API key dari `platform.openai.com`. |
| **💬 Chat Tutor Adaptif** | Prompt sistem profesional (lihat `src/prompts.js`) yang mempertimbangkan profil onboarding: level, tujuan, durasi harian, metode, kedalaman, preferensi visual/kuis, jadwal, target 3–6 bln. Parser respons tahan format OpenAI/Anthropic/Gemini/Responses + SSE. |
| **⏳ Indikator “Sedang Berpikir”** | Menampilkan durasi tunggu; setelah ≥20 detik muncul saran ganti model lebih cepat. |
| **📝 Onboarding ~11 Soal** | Multiple-choice (multi-select + catatan bebas): minat (20 kategori + bebas), tujuan, level, durasi harian, metode, kedalaman, visual, frekuensi kuis, jadwal, target jangka panjang. |
| **🧠 Kuis Interaktif** | Tombol **Buat kuis** / **Kuis dari pesan ini** → model balas JSON → app validasi (4 pilihan, 1 benar, no duplikat, posisi diacak) → tampil kartu A/B/C/D → penjelasan per soal → skor → tercatat ke progres. |
| **🌐 Riset Web (Wikipedia)** | API Wikipedia ID+EN (tanpa key) ditempel ke prompt bila pertanyaan butuh fakta terbaru — model wajib menyebut URL apa adanya. |
| **📈 Progres & Gamifikasi** | XP (benar +10, salah +2), streak harian, akurasi kuis, topik teruji, daftar kesalahan untuk diulang, badge, bar milestone XP. |
| **🗂 Sidebar Percakapan** | Judul dibangun otomatis dari pesan user pertama (maks ~72 chr), daftar scroll, tombol hapus per item. |
| **💾 Data Lokal & Backup** | localStorage (profil, chat, progres, provider+key). Backup/restore JSON, hapus semua. API key **hanya di perangkat ini**. |
| **🧭 Sidebar Baru** | Atas: **Chat baru** + logo. Bawah: **Menu Pengaturan (⚙)** dropdown berisi: Tutor chat, Penyedia AI, Profil belajar, Progres, Pengaturan, Data lokal. Versi app **tidak ditampilkan** di sidebar. |

---

## 🖼 Preview

| Welcome (Minimal) | Sidebar & Chat | Provider Setup | Kuis Interaktif |
|:---:|:---:|:---:|:---:|
| ![Welcome](docs/screenshots/welcome.png) | ![Chat](docs/screenshots/chat.png) | ![Provider](docs/screenshots/provider.png) | ![Quiz](docs/screenshots/quiz.png) |

> *Screenshot akan ditambahkan ke folder `docs/screenshots/` di release berikutnya.*

---

## 📥 Unduh Installer Windows

| Versi | File | SHA256 | Catatan |
|-------|------|--------|---------|
| **v0.6.0** | [`NORTH_0.6.0_x64-setup.exe`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.0/NORTH_0.6.0_x64-setup.exe) | `0b34b78c96903f964f0f82deea0a6b54c58c89f761d7efcd6c804370c249fcee` | NSIS installer, code-signed (jika tersedia) |
| Latest | [GitHub Releases](https://github.com/Al-Ghifari-ai/NORTH/releases/latest) | — | Selalu gunakan release terbaru |

**Cara install:** Jalankan `.exe` → Next → Install → Finish. SmartScreen: *More info → Run anyway*.

---

## 🛠 Build & Development

**Prasyarat:**
- Node.js LTS
- Rust (`rustup`)
- MSVC C++ Build Tools (Visual Studio Installer → Desktop development with C++)
- WebView2 Runtime

```bash
# Clone
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH

# Install deps
npm install

# Dev (hot reload)
npm run tauri dev

# Build installer (NSIS, x64)
npm run tauri build
# Output: src-tauri/target/release/bundle/nsis/NORTH_0.6.0_x64-setup.exe
```

**CI/CD:** Push ke `main` → GitHub Actions workflow **Windows installer** berjalan otomatis → artifact `NORTH-setup` siap diunduh di halaman Actions / Releases.

---

## 🚀 Quick Start (Pertama Kali)

1. **Buka aplikasi** → welcome screen minimal → klik **Mulai — hubungkan AI provider**
2. **Menu Pengaturan (⚙) → Penyedia AI** → pilih penyedia (OpenAI, Claude, Gemini, dll) → tempel API key → **Hubungkan**  
   (Model diambil otomatis; tidak perlu pilih manual. Hanya *Custom* yang butuh base URL + model.)
3. **Onboarding** → jawab ±11 soal → profil tersimpan.
4. **Chat**: tanya materi apapun, atau ketik `"buat kuis 5 soal tentang ..."`. Tombol **Buat kuis** / **Kuis dari pesan ini** juga tersedia.
5. **Progres** (di menu Pengaturan) → XP, streak, akurasi, daftar kesalahan, badge.

---

## 📁 Struktur Proyek

```
NORTH/
├── public/logo.png                 # Logo pegunungan (sumber ikon)
├── src/
│   ├── App.jsx                     # UI utama (React) — sidebar, welcome, chat, pages
│   ├── providers.js                # Registry provider, adapter, parser respons, fetch /models
│   ├── prompts.js                  # System prompt tutor + onboarding + validasi kuis
│   ├── storage.js                  # localStorage + migrasi Ridge→NORTH
│   └── styles.css                  # Clean design system (biru/cream, card putih, 1 aksen)
├── src-tauri/
│   ├── icons/                      # .ico, PNG 32/128/256 (dibuat dari public/logo.png)
│   ├── src/main.rs                 # HTTP proxy backend (reqwest) — bypass CORS
│   ├── tauri.conf.json             # Config: productName "NORTH", version, bundle
│   └── Cargo.toml
├── .github/workflows/
│   └── windows-installer.yml       # CI build NSIS installer x64
└── README.md
```

---

## 🔑 Provider yang Didukung (Built-in)

| Penyedia | Template ID | Base URL | Catatan |
|---|---|---|---|
| OpenAI / **Codex** | `openai` / `codex` | `https://api.openai.com/v1` | Codex = OpenAI API sama; butuh API key `platform.openai.com` |
| Anthropic (Claude) | `anthropic` | `https://api.anthropic.com/v1` | Header `anthropic-version: 2023-06-01` |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` | Key di URL query `?key=...` |
| DeepSeek | `deepseek` | `https://api.deepseek.com/v1` | OpenAI-compatible |
| OpenRouter | `openrouter` | `https://openrouter.ai/api/v1` | Banyak model gratis |
| Mistral | `mistral` | `https://api.mistral.ai/v1` | |
| NVIDIA NIM | `nvidia` | `https://integrate.api.nvidia.com/v1` | |
| Moonshot / Kimi | `moonshot` | `https://api.moonshot.ai/v1` | |
| Zhipu / GLM | `zhipu` | `https://open.bigmodel.cn/api/paas/v4` | |
| **Ollama (lokal)** | `ollama` | `http://localhost:11434/v1` | Server lokal harus jalan |
| **LM Studio (lokal)** | `lmstudio` | `http://localhost:1234/v1` | Server lokal harus jalan |
| **Custom** | `custom` | *bebas* | Base URL + API key + model + header kustom (JSON) |

> Semua provider bawaan: **hanya field API key** yang ditampilkan. Model diambil otomatis saat klik **Hubungkan**.

---

## 🧠 System Prompt Tutor (Ringkas)

Prompt lengkap ada di `src/prompts.js` → `buildSystemPrompt()`. Prinsip utamanya:

1. **Ajar apa yang user BENERAN mau** — jangan perluas ke topik tidak terkait
2. **Jelaskan cukup, tidak terlalu singkat/panjang** — clarity > brevity
3. **Bahasa natural seperti guru** — hindari robotik, jargon tak perlu, heading berlebihan
4. **Ajar untuk PAHAM** — apa, mengapa, bagaimana, kaitan, aplikasi
5. **Kontrol ruang lingkup** — fokus ke pertanyaan spesifik
6. **Struktur fleksibel** — pengantar, definisi, penjelasan, contoh, aplikasi, ringkasan (adaptif)
7. **Contoh WAJIB** — relevan, akurat, mudah dibayangkan
8. **Personal pakai profil** — adaptasi ke level, tujuan, metode, kedalaman, riwayat kesalahan
9. **Panjang adaptif** — simpel = singkat; kompleks = mendalam
10. **Kontinuitas belajar** — ingat topik sudah dibahas, konsep paham, performa kuis

---

## ⚠️ Keterbatasan Jujur

- **SQLite belum** — masih localStorage. Migrasi ke `tauri-plugin-sql` rencana berikutnya; ekspor JSON = jalur pindah data.
- **Gambar/diagram web belum** — prompt sudah melarang fabricate URL. Integrasi image search fase berikutnya.
- **CORS provider** — panggilan lewat proxy backend Tauri (`http_request`, reqwest), bukan WebView fetch. Server lokal (Ollama/LM Studio/proxy `localhost`) harus hidup sendiri.
- **Langganan ≠ API key** — ChatGPT Plus, Claude Pro, dll **bukan** API key. Pakai API key resmi dari platform masing-masing.

---

## 📄 Lisensi

MIT License — bebas gunakan, modifikasi, distribusi. Lihat [`LICENSE`](LICENSE) jika ada.

---

## 🙌 Kontribusi & Feedback

Issue, PR, saran fitur, laporan bug — welcome di [GitHub Issues](https://github.com/Al-Ghifari-ai/NORTH/issues).

---

<p align="center">
  <b>NORTH v0.6.0</b> — Dibangun dengan Tauri + React + Vite + Rust.<br>
  Logo pegunungan & desain oleh pemilik. AI tutor oleh <i>system prompt</i> profesional.
</p>
