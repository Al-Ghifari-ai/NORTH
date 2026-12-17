# NORTH — Personal AI Learning Platform (v0.6.2.2)

<p align="center">
  <img src="public/logo.png" alt="NORTH logo" width="110" height="110" style="border-radius:24px;box-shadow:0 12px 24px rgba(14,58,97,.25)">
  <h1 align="center">NORTH — Personal AI Learning Platform</h1>
  <p align="center"><b>v0.6.2.2</b> · Desktop app (Tauri + React + Vite) untuk belajar satu-satu dengan tutor AI pribadi.<br>BYOK — bawa API key sendiri, tidak ada server NORTH, tidak ada AI bawaan.</p>
  <p align="center">
    <img alt="License" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
    <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11%20%7C%20macOS%20(Apple%20Silicon)-blue?style=flat-square">
    <img alt="Build Windows" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/windows.yml?label=Windows%20build&style=flat-square">
    <img alt="Build macOS" src="https://img.shields.io/github/actions/workflow/status/Al-Ghifari-ai/NORTH/macos.yml?label=macOS%20build&style=flat-square">
  </p>
</p>

---

## ✨ Baru di v0.6.2.2 — Sky & Glass

Rilis ini merombak pengalaman belajar NORTH: tampilan langit-awan dengan panel kaca, renderer konten edukatif lengkap, alur belajar terstruktur, dan kuis slide yang benar-benar terkunci setelah dijawab.

| Fitur | Yang berubah |
|---|---|
| **🎨 UI baru Sky & Glass** | Latar langit + awan, sidebar putih bersih, panel kaca (glassmorphism), welcome hero “WELCOME TO THE NORTH”, komposer melayang, halaman profil/progres/pengaturan baru. |
| **📝 Renderer Markdown lengkap** | Heading H1–H4, **tebal**, *miring*, ~~coret~~, daftar bertingkat, blockquote, pemisah, tautan, tabel Markdown dengan scroll horizontal, blok kode dengan label bahasa + syntax highlighting + tombol **Salin**. |
| **🧮 Renderer matematika & sains** | LaTeX via KaTeX: `$...$`, `$$...$$`, `\(...\)`, `\[...\]` — pecahan, pangkat, subskrip, akar, sigma, integral, persamaan kimia. Tidak ada lagi `$$`, `###`, `**` mentah di chat. |
| **🛡 Aman saat streaming** | Markdown/LaTeX/tabel yang belum selesai tidak merusak tampilan; HTML mentah dari model dimatikan; hanya KaTeX yang diinjeksi setelah parsing. |
| **🧠 Alur belajar terstruktur** | Saat mulai topik baru, tutor menanyakan tujuan, level, waktu harian, dan durasi lebih dulu — lalu menyusun roadmap harian yang disimpan di localStorage (`north.roadmaps.v2`), bukan cuma di riwayat chat. Panel rencana menampilkan progres, hari aktif, tombol **Mulai Hari N**, dan **Ubah rencana**. |
| **🎯 Pilihan akhir pelajaran** | Setelah menjelaskan, tutor berhenti dan menampilkan tombol: **Perdalam topik · Contoh lain · Uji pemahaman · Ringkas · Lanjut hari berikutnya** (bila ada roadmap). |
| **🃏 Kuis berbasis slide** | Satu soal per layar, pilih A/B/C/D satu kali → jawaban langsung **terkunci** (tidak bisa dijawab ulang), tombol **Pertanyaan berikutnya →**, lalu **Lihat hasil** → panel skor + analisis tiap soal + pembahasan → **Tutup**. Kuis yang selesai disembunyikan menjadi ringkasan “Kuis selesai · jawaban sudah terkunci” dan status `done/scored` tersimpan, jadi tetap terkunci setelah aplikasi dibuka ulang. |
| **🚫 Kuis tidak mengarang** | Soal dibuat dari **materi pelajaran di percakapan** (prompt “satu-satunya sumber kebenaran”), lalu difilter otomatis: soal yang tidak didukung token materi dibuang, dan bila tidak ada soal yang lolos kuis ditolak dengan pesan jelas. |
| **⚡ Streaming + performa** | Streaming SSE via fetch untuk provider OpenAI-compatible, Anthropic, dan Gemini (fallback otomatis ke backend Tauri bila CORS menolak). Konteks dipangkas: 10 pesan terakhir, maks 7.000 karakter per pesan, total ±24.000 karakter. Pengukuran time-to-first-token & total ditampilkan di bawah jawaban. |
| **🧭 Kontinuitas** | Roadmap aktif, hari yang sudah selesai, topik, kesalahan berulang, dan progres kuis masuk ke system prompt setiap percakapan. |
| **🧹 Perbaikan bug** | Menjawab kuis dua kali (tombol tidak terkunci), kuis yang tidak pernah menutup, kuis di luar materi, dan bug JSX `apiKey` yang membuat build gagal. |

---

## 🖼 Tampilan

| Welcome | Chat & Tutor |
|:---:|:---:|
| ![Welcome](docs/screenshots/welcome.jpg) | ![Chat](docs/screenshots/chat.jpg) |

| Kuis Slide | Progres |
|:---:|:---:|
| ![Kuis](docs/screenshots/quiz.jpg) | ![Progres](docs/screenshots/progress.jpg) |

| Profil Belajar | Pengaturan |
|:---:|:---:|
| ![Profil](docs/screenshots/profile.jpg) | ![Pengaturan](docs/screenshots/settings.jpg) |

| Penyedia AI | Onboarding |
|:---:|:---:|
| ![Penyedia](docs/screenshots/provider.jpg) | ![Onboarding](docs/screenshots/onboarding.jpg) |

Semua gambar contoh ada di [`docs/screenshots/`](docs/screenshots).

---

## 🎯 Apa itu NORTH?

NORTH adalah **desktop app belajar pribadi** yang menghubungkanmu ke penyedia AI pilihanmu (OpenAI, Claude, Gemini, DeepSeek, OpenRouter, Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM, Ollama, LM Studio, atau custom endpoint) — lalu berperan sebagai **tutor yang menyesuaikan gaya belajar, level, tujuan, dan ritme kamu**.

- **Tidak ada AI bawaan** — kamu bawa API key sendiri (BYOK)
- **Data 100% lokal** — chat, profil, progres, roadmap, API key hanya di perangkat ini
- **Satu chat untuk segalanya** — tanya materi, minta kuis, riset Wikipedia, ikuti roadmap

---

## 🧠 Cara NORTH mengajar

Prompt tutor ada di `src/prompts.js` (`buildSystemPrompt`). Prinsip utamanya:

1. **Ajar yang benar-benar ditanya** — jangan melebar ke topik tak terkait.
2. **Bukan definisi saja** — jelaskan apa, mengapa, bagaimana mekanismenya, kaitannya, dan penerapannya.
3. **Contoh wajib relevan & akurat** — bukan contoh asal-asalan untuk memperpanjang jawaban.
4. **Bahasa natural** — seperti guru menjelaskan langsung; istilah teknis langsung dijelaskan.
5. **Berhenti di akhir pelajaran** — tawarkan pilihan lanjutan, jangan lompat ke topik baru.
6. **Topik baru → tanya dulu** — tujuan, level, waktu harian, durasi → susun roadmap JSON ` ```roadmap ` yang divalidasi dan disimpan aplikasi.
7. **Akurasi di atas kelancaran** — dilarang mengarang fakta/jurnal/tautan; sumber web hanya dari Wikipedia yang diberikan, sebut URL apa adanya.
8. **Kuis hanya dari materi** — aplikasi punya generator kuis interaktif sendiri; tutor tidak menulis soal pilihan ganda di chat.
9. **Kontinuitas** — roadmap, hari aktif, kesalahan terakhir, dan hasil kuis dipakai untuk penjelasan berikutnya.
10. **Format wajib** — Markdown rapi, tabel standar, blok kode berlabel bahasa, rumus LaTeX `$...$` / `$$...$$`.

---

## 🃏 Cara kerja kuis v0.6.0

1. Klik **Buat Kuis** / **Uji pemahaman**, atau ketik permintaan kuis di chat.
2. NORTH mengumpulkan **materi pelajaran** dari pesan-pesan terakhir (maks ±5.600 karakter) dan mengirimnya sebagai satu-satunya sumber kebenaran ke model.
3. Respons JSON divalidasi: tepat 4 opsi unik, tepat 1 jawaban benar, penjelasan wajib, posisi jawaban diacak.
4. `groundQuiz()` membuang soal yang tidak punya dukungan token dari materi; bila semua soal tidak didukung, kuis tidak ditampilkan.
5. Kuis tampil **satu soal per slide**:
   - pilih opsi → langsung ada umpan balik benar/salah + pembahasan; opsi terkunci (`disabled`);
   - **Pertanyaan berikutnya →** sampai soal terakhir;
   - **Lihat hasil** → skor + daftar analisis tiap soal (jawabanmu, jawaban benar, pembahasan);
   - **Tutup** → kartu mengecil menjadi “Kuis selesai · jawaban sudah terkunci”;
   - status `progress`, `done`, `scored` ikut tersimpan di pesan, jadi kuis tidak bisa dijawab dua kali walau aplikasi ditutup-buka.

---

## 📥 Unduh & Build

### Unduh installer

| Versi | File | Catatan |
|---|---|---|
| **v0.6.2.2 (Windows)** | [`NORTH_0.6.2.2_x64-setup.exe`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.2.2/NORTH_0.6.2.2_x64-setup.exe) | NSIS installer x64 — Windows 10/11 |
| **v0.6.2.2 (macOS)** | [`NORTH_0.6.2.2_aarch64.dmg`](https://github.com/Al-Ghifari-ai/NORTH/releases/download/v0.6.2.2/NORTH_0.6.2.2_aarch64.dmg) | Universal DMG — macOS 13+ (Apple Silicon) |

Installer dibangun otomatis oleh GitHub Actions setiap push ke `main`:

- **Windows**: Buka tab **Actions → Windows installer** → unduh artifact **NORTH-setup** (`NORTH_0.6.2.2_x64-setup.exe`).
- **macOS**: Buka tab **Actions → macOS installer (Apple Silicon)** → unduh artifact **NORTH-macos-arm64** (`NORTH_0.6.2.2_aarch64.dmg`).

Atau build sendiri:

**Prasyarat Windows:** Node.js LTS · Rust (`rustup`) · MSVC C++ Build Tools · WebView2 Runtime

```bash
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH
npm install
npm run tauri dev      # pengembangan
npm run tauri build    # installer NSIS x64
# Output: src-tauri/target/release/bundle/nsis/NORTH_0.6.2.2_x64-setup.exe
```

**Prasyarat macOS:** Node.js LTS · Rust (`rustup`) · Xcode Command Line Tools

```bash
git clone https://github.com/Al-Ghifari-ai/NORTH.git
cd NORTH
npm install
npm run tauri dev      # pengembangan
npm run tauri build -- --target aarch64-apple-darwin
# Output: src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/NORTH_0.6.2.2_aarch64.dmg
```

> Installer lama sudah dihapus dari repo. Selalu ambil build dari Actions/Releases terbaru.

---

## 🛠 Teknologi

| Lapisan | Teknologi |
|---|---|
| UI | React 18 + Vite 5 |
| Desktop | Tauri 2 (Rust) — jendela native Windows & macOS, proxy HTTP `http_request` via reqwest |
| Markdown | markdown-it 15 |
| Matematika | KaTeX 0.19 |
| Kode | highlight.js 11 |
| Ikon | lucide-react |
| Font | Figtree + Bricolage Grotesque (lokal, `@fontsource`) |
| Data | localStorage (key `north.*.v2`) — siap migrasi ke SQLite |

> Bundle berisi semua aset (font, KaTeX, latar langit) — aplikasi tetap jalan offline kecuali panggilan ke provider AI.

---

## 📁 Struktur Proyek

```
NORTH/
├── public/
│   ├── logo.png                 # Logo pegunungan
│   ├── sky-app.jpg              # Latar utama aplikasi
│   ├── sky-setup.jpg            # Latar setup
│   ├── sky-welcome.jpg          # Latar welcome
│   └── welcome-clouds.png       # Awan
├── docs/screenshots/            # Contoh gambar UI v0.6.2.2
├── src/
│   ├── App.jsx                  # UI utama — welcome, sidebar, chat, kuis, roadmap, profil, progres, pengaturan, data
│   ├── markdown.jsx             # Renderer Markdown + KaTeX + highlight.js + tombol Salin
│   ├── quiz.jsx                 # Kuis slide (satu jawaban, terkunci, hasil & analisis)
│   ├── prompts.js               # System prompt, onboarding, parser roadmap, validasi & grounding kuis
│   ├── providers.js             # Registry provider, adapter chat/stream, parser respons, web search
│   ├── storage.js               # localStorage + migrasi Ridge→NORTH + roadmap
│   ├── styles.css               # Desain Sky & Glass
│   └── main.jsx
├── src-tauri/
│   ├── src/main.rs              # HTTP proxy backend (reqwest) — bypass CORS
│   ├── tauri.conf.json          # productName "NORTH", version 0.6.2.2, CSP, bundle NSIS + DMG
│   ├── Cargo.toml / Cargo.lock
│   └── icons/
├── .github/workflows/windows.yml
├── .github/workflows/macos.yml
├── package.json                 # version 0.6.2.2
└── README.md
```

---

## 🔑 Provider yang Didukung

| Penyedia | Template ID | Base URL | Catatan |
|---|---|---|---|
| OpenAI / **Codex** | `openai` / `codex` | `https://api.openai.com/v1` | Codex = API OpenAI yang sama; butuh API key `platform.openai.com` |
| Anthropic (Claude) | `anthropic` | `https://api.anthropic.com/v1` | Header `anthropic-version: 2023-06-01`; streaming didukung |
| Google Gemini | `gemini` | `https://generativelanguage.googleapis.com/v1beta` | Key di URL query; streaming `alt=sse` |
| DeepSeek | `deepseek` | `https://api.deepseek.com/v1` | OpenAI-compatible |
| OpenRouter | `openrouter` | `https://openrouter.ai/api/v1` | Banyak model |
| Mistral | `mistral` | `https://api.mistral.ai/v1` | |
| NVIDIA NIM | `nvidia` | `https://integrate.api.nvidia.com/v1` | |
| Moonshot / Kimi | `kimi` | `https://api.moonshot.ai/v1` | |
| Zhipu / GLM | `glm` | `https://open.bigmodel.cn/api/paas/v4` | |
| **Ollama (lokal)** | `ollama` | `http://localhost:11434/v1` | Aktifkan `OLLAMA_ORIGINS=*` untuk streaming langsung |
| **LM Studio (lokal)** | `lmstudio` | `http://localhost:1234/v1` | Server lokal harus jalan |
| **Custom** | `custom` | *bebas* | Base URL + API key + model + header kustom (JSON) |

Provider bawaan hanya menampilkan field API key; model diambil otomatis dari `/models` saat klik **Lanjut**. Hanya **Custom** (dan Ollama/LM Studio untuk base URL) yang menampilkan pilihan model manual.

---

## 🧩 Penyimpanan Lokal

Key localStorage (`north.*.v2`): `providers`, `activeProviderId`, `profile`, `conversations`, `activeConvId`, `progress`, `settings`, `roadmaps`. Backup/restore JSON di menu **Data lokal** mencakup semuanya (termasuk API key — simpan file dengan aman). Data lama dari era Ridge (`ridge.*.v2`) dimigrasikan otomatis.

---

## ⚠️ Keterbatasan Jujur

- **SQLite belum** — masih localStorage; roadmap sudah punya key sendiri (`north.roadmaps.v2`), ekspor JSON = jalur pindah data.
- **Streaming lewat fetch langsung** — bila provider menolak CORS, NORTH otomatis jatuh ke proxy Tauri non-streaming. Matikan **Streaming jawaban** di Pengaturan bila provider lambat/bermasalah.
- **Kuis di luar materi** — grounding memakai heuristik token; bila materi sangat pendek atau bahasa kuis berbeda, soal bisa ikut terbuang. Model yang patuh instruksi memberi hasil terbaik.
- **Riset web hanya Wikipedia** (ID+EN, tanpa key) — bukan pencarian umum.
- **Gambar/diagram web belum** — prompt melarang mengarang URL gambar.
- **Langganan ≠ API key** — ChatGPT Plus, Claude Pro, dll bukan API key.
- **Installer harus dibangun di Windows/CI** — tidak ada installer 0.6.2.2 yang di-commit ke repo.

---

## 📄 Lisensi

MIT License — lihat [`LICENSE`](LICENSE).

---

## 🙌 Kontribusi & Feedback

Issue, PR, saran fitur, laporan bug — welcome di [GitHub Issues](https://github.com/Al-Ghifari-ai/NORTH/issues).

<p align="center">
  <b>NORTH v0.6.2.2</b> — Dibangun dengan Tauri + React + Vite + Rust.<br>
  Logo pegunungan & desain oleh pemilik. AI tutor oleh <i>system prompt</i> profesional.
</p>
