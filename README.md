# NORTH — Personal AI Learning Platform (v0.6.0)

Desktop app (Tauri + React + Vite) untuk belajar dengan satu tutor chat.
Bawa API key sendiri (BYOK) — tidak ada server NORTH, tidak ada AI bawaan.
Nama aplikasi sebelumnya Ridge; data `ridge.*` dimigrasikan otomatis ke
`north.*` saat pertama dibuka, tanpa kehilangan chat/profil/progres.

## Fitur yang berfungsi (v0.6.0)

- **Ikon aplikasi**: logo pegunungan dari pemilik (`public/logo.png` →
  `src-tauri/icons/*`, termasuk welcome hero beranimasi halus).
- **Provider BYOK simpel**: pilih penyedia (OpenAI/Codex, Claude, Gemini,
  DeepSeek, OpenRouter, Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM,
  Ollama lokal, LM Studio lokal, Custom) → tempel API key → **Hubungkan**.
  Model diambil otomatis dari `/models`; provider bawaan tidak menampilkan
  base URL/pilihan model. Hanya Custom yang bebas base URL + model.
  Codex memakai endpoint API OpenAI yang sama — login ChatGPT Plus/Pro
  saja tidak bisa dipakai, tetap butuh API key platform.openai.com.

- **Provider BYOK**: OpenAI, Anthropic (Claude), Google Gemini, DeepSeek, OpenRouter,
  Mistral, NVIDIA NIM, Moonshot/Kimi, Zhipu/GLM, Ollama lokal, LM Studio lokal,
  custom endpoint OpenAI-compatible (+ header kustom). Tes koneksi + ambil daftar
  model dari `/models`, pilih model, ganti provider tanpa kehilangan chat/progres.
- **Chat tutor asli**: prompt sistem terstruktur (level, tujuan, durasi harian,
  metode, kedalaman, preferensi visual/kuis) dari profil onboarding. Parser
  respons tahan format OpenAI/Anthropic/Gemini/Responses + SSE. Indikator
  “sedang berpikir” menampilkan durasi tunggu; setelah ≥20 detik muncul saran
  ganti model yang lebih cepat.
- **Onboarding ±10 soal** multiple-choice (multi-select + catatan bebas):
  minat, tujuan, level, durasi harian, metode, kedalaman, visual, kuis, jadwal, target.
- **20 kategori awal** + topik bebas (bukan pagar).
- **Kuis interaktif JSON**: tombol **Buat kuis** / **Kuis dari pesan ini** selalu
  memberi kabar (proses → sukses/gagal terlihat di chat). Model membalas JSON,
  app memvalidasi (tepat 4 pilihan, 1 benar, tanpa duplikat, posisi jawaban
  diacak), tampil sebagai kartu A/B/C/D, penjelasan per soal, skor, tercatat ke progres.
- **Riset web**: Wikipedia ID+EN via API (tanpa key), ditempel ke prompt bila
  pertanyaan butuh fakta terbaru — model wajib menyebut URL apa adanya.
- **Progres & gamifikasi**: XP (benar +10, salah +2), streak, akurasi kuis,
  topik teruji, daftar kesalahan untuk diulang, badge, bar milestone XP.
- **Halaman playful**: Profil belajar, Pengaturan, Data lokal, dan Progres
  belajar memakai kartu warna-warni yang rapi dan responsif.
- **Sidebar percakapan**: judul dibangun ulang dari pesan user pertama
  (maks ~72 karakter), daftar bisa di-scroll, tombol hapus per item.
- **Data lokal**: localStorage (profil, chat, progres, provider+key).
  Backup/restore JSON, hapus semua. API key hanya di perangkat ini.

## Belum / keterbatasan jujur

- **SQLite belum** — masih localStorage. Migrasi ke `tauri-plugin-sql`
  adalah langkah berikutnya; ekspor JSON = jalur pindah data.
- **Gambar web/diagram belum** — prompt sudah mengatur batasnya (dilarang
  fabricate URL). Integrasi image search adalah fase berikutnya.
- **CORS provider**: panggilan provider lewat proxy backend Tauri
  (`http_request`, reqwest), bukan WebView fetch — jadi tidak kena CORS.
  Server lokal (Ollama/LM Studio/proxy `localhost`) harus hidup sendiri.
- Langganan (ChatGPT Plus/Claude Code/dll) ≠ API key. Pakai API key resmi.

## Jalankan

Prasyarat: Node.js LTS, Rust (rustup), MSVC C++ Build Tools, WebView2.

    npm install
    npm run tauri dev      # pengembangan
    npm run tauri build    # installer NSIS di src-tauri\target\release\bundle\nsis

Tanpa install lokal: push ke GitHub, workflow **Windows installer** berjalan
otomatis pada push ke `main`; unduh artifact `NORTH-setup`.

## Cara pakai pertama

1. Menu **Penyedia AI** → tambah penyedia → tempel API key → **Tes koneksi**
   → **Ambil model** → pilih model → **Simpan & aktifkan**.
2. **Onboarding** → jawab ±10 soal → profil tersimpan.
3. Di chat: tanya materi, atau ketik “buat kuis 5 soal tentang …”.
   Tombol **Buat kuis** juga tersedia.
4. Menu **Progres** untuk XP/streak/akurasi; **Data lokal** untuk backup.

Arsitektur: `src/providers.js` (registry + adapter + parser respons),
`src/prompts.js` (prompt tutor + onboarding + validasi kuis),
`src/storage.js` (localStorage + migrasi Ridge→NORTH), `src/App.jsx` (UI),
`src-tauri/src/main.rs` (proxy HTTP backend). Satu model terpilih menangani
chat+kuis+riset — tanpa routing per tugas.
